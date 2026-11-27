require("./setupEnv");
const {
  test,
  describe,
  before: beforeAll,
  after: afterAll,
  beforeEach,
} = require("node:test");
const { expect } = require("expect");
const jest = require("jest-mock");
const testEach = (cases) => (name, work) => {
  for (const value of cases) test(name.replace("%s", value), () => work(value));
};
const mongoose = require("mongoose");
const { MongoMemoryReplSet } = require("mongodb-memory-server");
const request = require("supertest");
const jwt = require("jsonwebtoken");
const M = require("../src/models");
const app = require("../src/app");
const swaps = require("../src/services/scheduleSwapRequest.service");
const changes = require("../src/services/slotChangeRequest.service");
const copies = require("../src/services/courseOfferingCopy.service");
const lifecycle = require("../src/services/advisingLifecycle.service");
const { SLOT_FIELDS } = require("../src/services/scheduleEntry.service");

let repl, f;
const id = () => new mongoose.Types.ObjectId();
const auth = (u) => ({
  Authorization: `Bearer ${jwt.sign({ sub: String(u._id) }, process.env.JWT_SECRET)}`,
});
const url = "/api/schedules/me/swap-requests";
const changeUrl = "/api/schedules/me/change-requests";
beforeAll(async () => {
  repl = await MongoMemoryReplSet.create({
    replSet: { count: 1, storageEngine: "wiredTiger" },
  });
  await mongoose.connect(repl.getUri());
  await Promise.all(Object.values(M).map((m) => m.init()));
});
afterAll(async () => {
  await mongoose.disconnect();
  if (repl) await repl.stop();
});
beforeEach(async () => {
  await Promise.all(Object.values(M).map((m) => m.deleteMany({})));
  const now = Date.now();
  const term = await M.AcademicTerm.create({
    createdBy: id(),
    academicYear: "2026-2027",
    season: "WINTER",
    termStart: new Date(now - 86400000),
    termEnd: new Date(now + 90 * 86400000),
    teachingStart: new Date(now - 86400000),
    teachingEnd: new Date(now + 80 * 86400000),
    advisingDeadline: new Date(now + 86400000),
    swapDeadline: new Date(now + 86400000),
  });
  const users = {};
  for (const [i, name] of [
    "alice",
    "bob",
    "carol",
    "advising",
    "advisor",
    "coordinator",
    "admin",
  ].entries()) {
    const role =
      name === "admin"
        ? "ADMINISTRATOR"
        : name === "coordinator"
          ? "COORDINATOR"
          : name === "advisor"
            ? "ADVISOR"
            : "STUDENT";
    users[name] = {
      _id: id(),
      role,
      isActive: true,
      fullName: `PRIVATE ${name}`,
      email: `${name}@example.test`,
      passwordHash: "test",
      ...(role === "STUDENT"
        ? {
            studentProfile: {
              studentId: `55-100${i}`,
              studentType: name === "advising" ? "ADVISING" : "NORMAL",
              major: "CS",
              currentSemester: 5,
              studyGroup: "1",
              academicStanding: "GOOD_ACADEMIC_STANDING",
              gpa: 2,
            },
          }
        : {}),
      ...(role === "ADVISOR"
        ? { advisorProfile: { advisingStatus: "ACTIVE" } }
        : {}),
    };
  }
  users.advising.studentProfile.advisorHistory = [{
    advisor: users.advisor._id, assignedAt: new Date(), assignedBy: users.coordinator._id,
  }];
  await M.User.collection.insertMany(Object.values(users));
  const course = await M.Course.create({
    createdBy: id(),
    code: "CS101",
    name: "Testing",
    lectureHours: 4,
    tutorialHours: 4,
    labHours: 4,
    courseType: "CORE",
    majors: ["CS"],
    recommendedSemester: 5,
    offeringSeasons: ["WINTER"],
  });
  const instructor = await M.Instructor.create({
    fullName: "Instructor",
    email: "instructor@example.test",
  });
  const offering = await M.CourseOffering.create({
    createdBy: id(),
    course: course._id,
    term: term._id,
    publicationStatus: "PUBLISHED",
    instructors: [instructor._id],
    eligibleGroups: [{ major: "CS", semester: 5 }],
  });
  const entries = {},
    templates = {};
  for (const groupNumber of [1, 2, 3]) {
    const entry = { course: course._id, offering: offering._id };
    for (const [i, [field, type]] of SLOT_FIELDS.entries()) {
      const slot = await M.SlotGroup.create({
        term: term._id,
        offering: offering._id,
        type,
        groupNumber: groupNumber * 10 + (field.endsWith("2") ? 1 : 0),
        day: "MONDAY",
        startTime: `${String(i + 8).padStart(2, "0")}:00`,
        endTime: `${String(i + 9).padStart(2, "0")}:00`,
        room: `R${groupNumber}-${i}`,
        maxCapacity: 20,
        assignedCount: groupNumber === 1 ? 1 : groupNumber === 2 ? 2 : 0,
      });
      entry[field] = slot._id;
    }
    entries[groupNumber] = entry;
    const group = await M.GroupSchedule.create({
      createdBy: id(),
      term: term._id,
      major: "CS",
      semester: 5,
      groupNumber,
      entries: [entry],
    });
    templates[groupNumber] = await M.ScheduleTemplate.create({
      createdBy: id(),
      term: term._id,
      groupSchedule: group._id,
      templateIdentifier: `${groupNumber}`,
      publicationStatus: "PUBLISHED",
      entries: [entry],
    });
  }
  const schedules = {};
  for (const name of ["alice", "bob", "carol", "advising"]) {
    const group = name === "alice" || name === "advising" ? 1 : 2;
    schedules[name] = await M.Schedule.create({
      student: users[name]._id,
      term: term._id,
      scheduleType: name === "advising" ? "ADVISING" : "STANDARD",
      workflowStatus:
        name === "advising" ? "READY_FOR_STUDENT_REVIEW" : "SCHEDULE_ASSIGNED",
      groupNumber: group,
      template: templates[group]._id,
      entries: [entries[group]],
    });
    if (name !== "advising")
      await M.CourseEnrollment.create({
        student: users[name]._id,
        term: term._id,
        course: course._id,
        status: "IN_PROGRESS",
        creditHours: 12,
      });
  }
  f = {
    term,
    users,
    course,
    instructor,
    offering,
    entries,
    templates,
    schedules,
  };
});
const post = (user, path, body) =>
  request(app).post(path).set(auth(user)).send(body);
const createSwap = () => swaps.create(f.users.alice, [{groupNumber:2,tutorialNumber:2},{groupNumber:3,tutorialNumber:3}]);
const changeBody = () => ({
  courseId: String(f.course._id),
  componentType: "LECTURE",
  currentSlotId: String(f.entries[1].lectureSlot2),
  preferenceNote: "Prefer group 3 on Tuesday",
});
const newSlot = () =>
  M.SlotGroup.create({
    term: f.term._id,
    offering: f.offering._id,
    type: "LECTURE",
    groupNumber: 99,
    day: "TUESDAY",
    startTime: "10:00",
    endTime: "11:00",
    room: "NEW",
    maxCapacity: 20,
  });


const confirm = async (actor, requestId) => {
  const preview = await swaps.compare(actor, requestId);
  return swaps.complete(actor, requestId, preview.comparisonVersion);
};
const addDave = async () => {
  const user = { ...f.users.carol, _id: id(), fullName: "PRIVATE dave", email: "dave@example.test",
    studentProfile: { ...f.users.carol.studentProfile, studentId: "55-88888" } };
  await M.User.collection.insertOne(user);
  const schedule = await M.Schedule.create({ student: user._id, term: f.term._id,
    scheduleType: "STANDARD", workflowStatus: "SCHEDULE_ASSIGNED", groupNumber: 3,
    template: f.templates[3]._id, entries: [f.entries[3]] });
  return { user, schedule };
};

test("tutorial matching checks both group and tutorial numbers", async () => {
  const r = await swaps.create(f.users.alice, [{groupNumber:2,tutorialNumber:2}]);
  expect((await swaps.listOpen(f.users.bob)).map(r=>String(r.id))).toEqual([String(r.id)]);
  await M.Schedule.updateOne({ _id: f.schedules.bob._id }, { $set: { groupNumber: 1 } });
  expect(await swaps.listOpen(f.users.bob)).toEqual([]);
  const dave = await addDave();
  expect(await swaps.listOpen(dave.user)).toEqual([]);
  expect(await swaps.listOpen(f.users.alice)).toEqual([]);
});

test("ignore is private, persistent, and a genuinely new request becomes visible", async () => {
  const r = await swaps.create(f.users.alice, [{groupNumber:2,tutorialNumber:2}]);
  await swaps.ignore(f.users.bob, r.id);
  expect(await swaps.listOpen(f.users.bob)).toEqual([]);
  expect(await swaps.listOpen(f.users.bob)).toEqual([]);
  expect(await swaps.listOpen(f.users.carol)).toHaveLength(1);
  expect((await M.ScheduleSwapRequest.findById(r.id)).status).toBe("OPEN");
  await swaps.withdraw(f.users.alice, r.id);
  await swaps.create(f.users.alice, [{groupNumber:2,tutorialNumber:2}]);
  expect(await swaps.listOpen(f.users.bob)).toHaveLength(1);
});

test("verify lists each pre-completion check, passes for an eligible request, and writes nothing", async () => {
  const r = await createSwap();
  const before = await M.Schedule.find().sort({_id:1}).lean();
  const result = await swaps.verify(f.users.bob, r.id);
  expect(result.passed).toBe(true);
  expect(result.checks.map((c) => c.key)).toEqual(["deadline", "status", "membership", "term", "processed", "subjects"]);
  expect(result.checks.every((c) => c.passed)).toBe(true);
  expect(await M.Schedule.find().sort({_id:1}).lean()).toEqual(before);
  // A withdrawn request no longer passes, and says which check failed.
  await swaps.withdraw(f.users.alice, r.id);
  const after = await swaps.verify(f.users.bob, r.id);
  expect(after.passed).toBe(false);
  expect(after.checks.find((c) => c.key === "status")).toMatchObject({ passed: false });
});

test("comparison is anonymous, includes both complete schedules, and makes no writes", async () => {
  const r = await createSwap();
  const before = await M.Schedule.find().sort({_id:1}).lean();
  const preview = await swaps.compare(f.users.bob, r.id);
  expect(preview.mine).toMatchObject({groupNumber:2,tutorialNumber:2});
  expect(preview.theirs).toMatchObject({groupNumber:1,tutorialNumber:1});
  expect(preview.mine.week.MONDAY).toHaveLength(6);
  expect(preview.theirs.week.MONDAY).toHaveLength(6);
  const serialized=JSON.stringify(preview);
  for(const user of [f.users.alice,f.users.bob])
    for(const secret of [user.fullName,user.email,String(user._id),user.studentProfile.studentId])
      expect(serialized).not.toContain(secret);
  expect(await M.Schedule.find().sort({_id:1}).lean()).toEqual(before);
});

test("confirmation exchanges only both tutorial slots, preserving groups, lecture/lab slots, registrations and seat counts", async () => {
  const r=await createSwap();
  const registrations=await M.CourseEnrollment.find().lean();
  const seats=await M.SlotGroup.find().sort({_id:1}).lean();
  await confirm(f.users.bob,r.id);
  const a=await M.Schedule.findById(f.schedules.alice._id), b=await M.Schedule.findById(f.schedules.bob._id);
  expect(a.tutorialNumber).toBe(2);expect(b.tutorialNumber).toBe(1);
  expect(a.groupNumber).toBe(1);expect(b.groupNumber).toBe(2);
  for(const [field,type] of SLOT_FIELDS){
    expect(String(a.entries[0][field])).toBe(String(f.entries[type==='TUTORIAL'?2:1][field]));
    expect(String(b.entries[0][field])).toBe(String(f.entries[type==='TUTORIAL'?1:2][field]));
  }
  expect(await M.CourseEnrollment.find().lean()).toEqual(registrations);
  expect(await M.SlotGroup.find().sort({_id:1}).lean()).toEqual(seats);
  expect(await swaps.listOpen(f.users.carol)).toEqual([]);
  expect((await swaps.history(f.users.bob))[0].status).toBe('COMPLETED');
  expect((await swaps.history(f.users.alice))[0].status).toBe('COMPLETED');
  const schedules=require('../src/services/schedule.service');
  expect((await schedules.getScheduleView(f.users.alice, f.users.alice)).tutorial).toBe('2');
});

test("completion invalidates the acceptor's other request, preserves history and rejects stale confirmations", async () => {
  const own=await swaps.create(f.users.bob, [{groupNumber:1,tutorialNumber:1}]);
  const other=await createSwap();
  const stale=await swaps.compare(f.users.alice,own.id);
  await confirm(f.users.bob,other.id);
  const deleted=await M.ScheduleSwapRequest.findById(own.id);
  expect(deleted.status).toBe('WITHDRAWN');expect(deleted.invalidationReason).toContain('another tutorial swap');
  expect((await M.ScheduleSwapRequest.findById(other.id)).status).toBe('COMPLETED');
  expect((await swaps.history(f.users.bob)).map(r=>r.status).sort()).toEqual(['COMPLETED','WITHDRAWN']);
  await expect(swaps.complete(f.users.alice,own.id,stale.comparisonVersion)).rejects.toMatchObject({code:'SWAP_INELIGIBLE'});
});

test("available requests recalculate for both new tutorial assignments and repeated swaps are allowed", async () => {
  const dave=await addDave();
  const future=await swaps.create(dave.user, [{groupNumber:2,tutorialNumber:2}]);
  const forBob=await swaps.create(f.users.carol, [{groupNumber:1,tutorialNumber:1}]);
  const first=await swaps.create(f.users.alice, [{groupNumber:2,tutorialNumber:2}]);
  expect((await swaps.listOpen(f.users.alice)).map(r=>String(r.id))).toContain(String(forBob.id));
  expect((await swaps.listOpen(f.users.alice)).map(r=>String(r.id))).not.toContain(String(future.id));
  await confirm(f.users.bob,first.id);
  const next=await swaps.listOpen(f.users.alice);
  expect(next.map(r=>String(r.id))).toContain(String(future.id));
  expect(next.map(r=>String(r.id))).not.toContain(String(forBob.id));
  expect((await swaps.listOpen(f.users.bob)).map(r=>String(r.id))).toContain(String(forBob.id));
  await confirm(f.users.alice,future.id);
  expect((await swaps.context(f.users.alice)).current.tutorialNumber).toBe(3);
  await swaps.create(f.users.alice, [{groupNumber:1,tutorialNumber:1}]);
});

test("one active request and one simultaneous confirmation are enforced", async () => {
  const results=await Promise.allSettled([createSwap(),createSwap()]);
  expect(results.filter(r=>r.status==='fulfilled')).toHaveLength(1);
  expect(await M.ScheduleSwapRequest.countDocuments({student:f.users.alice._id,status:'OPEN'})).toBe(1);
  const r=results.find(r=>r.status==='fulfilled').value;
  const previews=await Promise.all([swaps.compare(f.users.bob,r.id),swaps.compare(f.users.carol,r.id)]);
  const completions=await Promise.allSettled([
    swaps.complete(f.users.bob,r.id,previews[0].comparisonVersion),
    swaps.complete(f.users.carol,r.id,previews[1].comparisonVersion),
  ]);
  expect(completions.filter(r=>r.status==='fulfilled')).toHaveLength(1);
  expect(completions.filter(r=>r.status==='rejected')).toHaveLength(1);
});

test("different requests cannot simultaneously exchange the same student's assignment", async () => {
  const dave=await addDave();
  const a=await createSwap(), b=await swaps.create(dave.user, [{groupNumber:2,tutorialNumber:2}]);
  const previews=await Promise.all([swaps.compare(f.users.bob,a.id),swaps.compare(f.users.bob,b.id)]);
  const results=await Promise.allSettled([
    swaps.complete(f.users.bob,a.id,previews[0].comparisonVersion),
    swaps.complete(f.users.bob,b.id,previews[1].comparisonVersion),
  ]);
  expect(results.filter(r=>r.status==='fulfilled')).toHaveLength(1);
});

test("coordinator reassignment atomically invalidates requests and updates tutorial readers", async () => {
  const own=await createSwap();
  const preview=await swaps.compare(f.users.bob,own.id);
  await require('../src/services/schedule.service').assignStudentToTemplate(f.users.coordinator,String(f.users.alice._id),String(f.templates[3]._id));
  expect((await M.ScheduleSwapRequest.findById(own.id)).status).toBe('WITHDRAWN');
  expect((await swaps.history(f.users.alice))[0].invalidationReason).toContain('coordinator');
  expect((await swaps.context(f.users.alice)).current.tutorialNumber).toBe(3);
  expect(await swaps.listOpen(f.users.bob)).toEqual([]);
  await expect(swaps.complete(f.users.bob,own.id,preview.comparisonVersion)).rejects.toMatchObject({code:'SWAP_INELIGIBLE'});
});

test("coordinator can restore the original template after a tutorial-only swap", async () => {
  const r=await createSwap();await confirm(f.users.bob,r.id);
  const own=await swaps.create(f.users.alice, [{groupNumber:1,tutorialNumber:1}]);
  await require('../src/services/schedule.service').assignStudentToTemplate(f.users.coordinator,String(f.users.alice._id),String(f.templates[1]._id));
  expect((await swaps.context(f.users.alice)).current.tutorialNumber).toBe(1);
  expect((await M.ScheduleSwapRequest.findById(own.id)).status).toBe('WITHDRAWN');
});

test("stale comparison versions and direct confirmation without comparison are rejected", async () => {
  const r=await createSwap();
  await expect(swaps.complete(f.users.bob,r.id)).rejects.toMatchObject({code:'SWAP_PREVIEW_CHANGED'});
  const preview=await swaps.compare(f.users.bob,r.id);
  await M.Schedule.updateOne({_id:f.schedules.bob._id},{$set:{groupNumber:99}});
  await expect(swaps.complete(f.users.bob,r.id,preview.comparisonVersion)).rejects.toMatchObject({code:'SWAP_INELIGIBLE'});
});

test("rollback leaves both schedules and request unchanged when a write fails", async () => {
  const r=await createSwap();const preview=await swaps.compare(f.users.bob,r.id);
  const before=await M.Schedule.find().sort({_id:1}).lean();
  const spy=jest.spyOn(M.ScheduleSwapRequest.prototype,'save').mockRejectedValueOnce(new Error('write failed'));
  try{await expect(swaps.complete(f.users.bob,r.id,preview.comparisonVersion)).rejects.toThrow('write failed');}finally{spy.mockRestore();}
  expect(await M.Schedule.find().sort({_id:1}).lean()).toEqual(before);
  expect((await M.ScheduleSwapRequest.findById(r.id)).status).toBe('OPEN');
});

test("HTTP API enforces authentication, tutorial payload, anonymity, preview and ignored visibility", async () => {
  expect((await request(app).get(url+'/open')).status).toBe(401);
  expect((await post(f.users.alice,url,{desiredGroups:[2]})).status).toBe(400);
  expect((await post(f.users.advising,url,{desiredTutorialAssignments:[{groupNumber:2,tutorialNumber:2}]})).status).toBe(403);
  const created=await post(f.users.alice,url,{desiredTutorialAssignments:[{groupNumber:2,tutorialNumber:2}]});expect(created.status).toBe(201);
  const r=created.body.data;
  const comparison=await request(app).get(url+'/'+r.id+'/compare').set(auth(f.users.bob));
  expect(comparison.status).toBe(200);
  expect(JSON.stringify(comparison.body)).not.toContain(f.users.alice.fullName);
  expect((await post(f.users.bob,url+'/'+r.id+'/complete',{})).status).toBe(400);
  expect((await post(f.users.bob,url+'/'+r.id+'/ignore',{})).status).toBe(200);
  expect((await request(app).get(url+'/open').set(auth(f.users.bob))).body.data).toEqual([]);
  expect((await request(app).get(url+'/open').set(auth(f.users.carol))).body.data).toHaveLength(1);
});

test("live updates reach connected students after swap and coordinator commits without identities", async () => {
  const server=app.listen(0);
  await new Promise(resolve=>server.once('listening',resolve));
  const controller=new AbortController();let reader;
  try {
    const response=await fetch('http://127.0.0.1:'+server.address().port+'/api/schedules/me/updates',{
      headers:auth(f.users.bob),signal:controller.signal,
    });
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('text/event-stream');
    reader=response.body.getReader();
    const initial=await reader.read();expect(new TextDecoder().decode(initial.value)).toContain('schedule-updated');
    await createSwap();
    const pushed=await reader.read();
    const payload=new TextDecoder().decode(pushed.value);
    expect(payload).toContain('event: schedule-updated');
    expect(payload).not.toContain('PRIVATE');expect(payload).not.toContain('@');
    await require('../src/services/schedule.service').assignStudentToTemplate(f.users.coordinator,String(f.users.alice._id),String(f.templates[3]._id));
    const edited=await reader.read();expect(new TextDecoder().decode(edited.value)).toContain('schedule-updated');
  } finally {
    controller.abort();if(reader)await reader.cancel().catch(()=>{});
    server.closeAllConnections();await new Promise(resolve=>server.close(resolve));
  }
});

test("incompatible subjects and resulting tutorial clashes are rejected", async () => {
  const r=await createSwap();
  await M.SlotGroup.updateOne({_id:f.entries[2].tutorialSlot},{$set:{startTime:'08:00',endTime:'09:00'}});
  expect(await swaps.listOpen(f.users.bob)).toEqual([]);
  await expect(swaps.compare(f.users.bob,r.id)).rejects.toMatchObject({code:'SCHEDULE_NOT_PROCESSED'});
});

test("legacy group requests become Deleted Request history instead of confirmable tutorial requests", async () => {
  const legacyId=id();
  await M.ScheduleSwapRequest.collection.insertOne({_id:legacyId,student:f.users.alice._id,term:f.term._id,
    schedule:f.schedules.alice._id,current:{groupNumber:1,template:f.templates[1]._id,entries:[f.entries[1]]},
    desiredGroups:[2],courseCodes:[f.course.code],status:'OPEN',expiresAt:f.term.swapDeadline,createdAt:new Date()});
  expect(await swaps.listOpen(f.users.bob)).toEqual([]);
  const history=await swaps.history(f.users.alice);
  expect(history[0].status).toBe('WITHDRAWN');expect(history[0].invalidationReason).toContain('group-swap');
  expect(await M.ScheduleSwapRequest.countDocuments({_id:legacyId})).toBe(1);
  await swaps.create(f.users.alice, [{groupNumber:2,tutorialNumber:2}]);
});

test("request choices include every published tutorial grouped by group and exclude the current tutorial", async () => {
  const group=await M.GroupSchedule.create({createdBy:id(),term:f.term._id,major:'DMET',semester:7,groupNumber:9,entries:[]});
  await M.ScheduleTemplate.create({createdBy:id(),term:f.term._id,groupSchedule:group._id,templateIdentifier:'T99',publicationStatus:'PUBLISHED',entries:[]});
  await M.ScheduleTemplate.create({createdBy:id(),term:f.term._id,groupSchedule:group._id,templateIdentifier:'T98',publicationStatus:'UNPUBLISHED',entries:[]});
  const c=await swaps.context(f.users.alice);
  expect(c.eligibleTutorials).toEqual([2,3,99]);
  expect(c.eligibleTutorialGroups).toEqual([{groupNumber:2,tutorials:[2]},{groupNumber:3,tutorials:[3]},{groupNumber:9,tutorials:[99]}]);
  const r=await swaps.create(f.users.alice, [{groupNumber:9,tutorialNumber:99}]);
  expect(r.desiredTutorials).toEqual([99]);
  expect((await M.ScheduleSwapRequest.findById(r.id)).courseCodes).toEqual([f.course.code]);
});

test("the backend rejects requesting the student's current tutorial or an unpublished tutorial", async () => {
  await expect(swaps.create(f.users.alice, [{groupNumber:1,tutorialNumber:1}])).rejects.toMatchObject({code:'INVALID_DESIRED_TUTORIAL'});
  await M.ScheduleTemplate.updateOne({_id:f.templates[3]._id},{$set:{publicationStatus:'UNPUBLISHED'}});
  await expect(swaps.create(f.users.alice, [{groupNumber:3,tutorialNumber:3}])).rejects.toMatchObject({code:'INVALID_DESIRED_TUTORIAL'});
  expect(await M.ScheduleSwapRequest.countDocuments({student:f.users.alice._id})).toBe(0);
});

test("same tutorial number is allowed only in a different group and keeps its group identity after exchange", async () => {
  await M.ScheduleTemplate.updateOne({_id:f.templates[2]._id},{$set:{templateIdentifier:'T1'}});
  const own = {groupNumber:1,tutorialNumber:1}, other = {groupNumber:2,tutorialNumber:1};
  const c = await swaps.context(f.users.alice);
  expect(c.current).toMatchObject(own);
  expect(c.eligibleTutorialGroups).toContainEqual({groupNumber:2,tutorials:[1]});
  expect(c.eligibleTutorialGroups.some(g=>g.groupNumber===1&&g.tutorials.includes(1))).toBe(false);
  await expect(swaps.create(f.users.alice,[own])).rejects.toMatchObject({code:'INVALID_DESIRED_TUTORIAL'});
  const r=await swaps.create(f.users.alice,[other]);
  expect(r.desiredTutorialAssignments.map(t=>({groupNumber:t.groupNumber,tutorialNumber:t.tutorialNumber}))).toEqual([other]);
  expect((await swaps.listOpen(f.users.bob)).map(r=>String(r.id))).toContain(String(r.id));
  await confirm(f.users.bob,r.id);
  expect((await swaps.context(f.users.alice)).current).toMatchObject(other);
  expect((await swaps.context(f.users.bob)).current).toMatchObject(own);
  const saved=await M.Schedule.findById(f.schedules.alice._id);
  expect(saved.groupNumber).toBe(1);expect(saved.tutorialGroupNumber).toBe(2);
  const next=await swaps.context(f.users.alice);
  expect(next.eligibleTutorialGroups.some(g=>g.groupNumber===2&&g.tutorials.includes(1))).toBe(false);
  expect(next.eligibleTutorialGroups).toContainEqual({groupNumber:1,tutorials:[1]});
  const back=await swaps.create(f.users.alice,[own]);
  await confirm(f.users.bob,back.id);
  expect((await swaps.context(f.users.alice)).current).toMatchObject(own);
});

test("HTTP rejects the exact current pair but accepts the same tutorial number in a different group", async () => {
  await M.ScheduleTemplate.updateOne({_id:f.templates[2]._id},{$set:{templateIdentifier:'1'}});
  expect((await post(f.users.alice,url,{desiredTutorialAssignments:[{groupNumber:1,tutorialNumber:1}]})).status).toBe(400);
  const response=await post(f.users.alice,url,{desiredTutorialAssignments:[{groupNumber:2,tutorialNumber:1}]});
  expect(response.status).toBe(201);
  expect(response.body.data.desiredTutorialAssignments).toEqual([{groupNumber:2,tutorialNumber:1}]);
  await M.Schedule.updateOne({_id:f.schedules.carol._id},{$set:{groupNumber:3}});
  expect(await swaps.listOpen(f.users.carol)).toEqual([]);
});

test("earlier tutorial-only swaps recover their assignment group from the saved tutorial seats", async () => {
  const entries=[{...f.entries[1],tutorialSlot:f.entries[2].tutorialSlot,tutorialSlot2:f.entries[2].tutorialSlot2}];
  await M.Schedule.updateOne({_id:f.schedules.alice._id},{$set:{tutorialNumber:2,entries},$unset:{tutorialGroupNumber:1}});
  const c=await swaps.context(f.users.alice);
  expect(c.current).toMatchObject({groupNumber:2,tutorialNumber:2});
  expect(c.eligibleTutorialGroups.some(g=>g.groupNumber===2&&g.tutorials.includes(2))).toBe(false);
});

test("number-only selections are rejected instead of selecting tutorials in every group", async () => {
  await M.ScheduleTemplate.updateOne({_id:f.templates[2]._id},{$set:{templateIdentifier:'1'}});
  await expect(swaps.create(f.users.alice,[1])).rejects.toMatchObject({code:'INVALID_DESIRED_TUTORIAL'});
  expect(await M.ScheduleSwapRequest.countDocuments()).toBe(0);
});

test("ambiguous older number-only requests cannot be listed, compared or confirmed and stay in deleted history", async () => {
  const r=await swaps.create(f.users.alice,[{groupNumber:2,tutorialNumber:2}]);
  await M.ScheduleSwapRequest.updateOne({_id:r.id},{$unset:{desiredTutorialAssignments:1}});
  await expect(swaps.compare(f.users.bob,r.id)).rejects.toMatchObject({code:'SWAP_INELIGIBLE'});
  await expect(swaps.complete(f.users.bob,r.id,'a'.repeat(64))).rejects.toMatchObject({code:'SWAP_INELIGIBLE'});
  expect(await swaps.listOpen(f.users.bob)).toEqual([]);
  const history=await swaps.history(f.users.alice);
  expect(history[0].status).toBe('WITHDRAWN');
  expect(history[0].invalidationReason).toContain('exact group and tutorial');
  expect(await M.ScheduleSwapRequest.countDocuments({_id:r.id})).toBe(1);
});

test("both group and tutorial must match the same selected target, never two different targets", async () => {
  const r=await swaps.create(f.users.alice,[{groupNumber:2,tutorialNumber:2},{groupNumber:3,tutorialNumber:3}]);
  await M.ScheduleTemplate.updateOne({_id:f.templates[2]._id},{$set:{templateIdentifier:'3'}});
  // Bob is now Group 2 / Tutorial 3, which was never selected.
  expect(await swaps.listOpen(f.users.bob)).toEqual([]);
  await expect(swaps.compare(f.users.bob,r.id)).rejects.toMatchObject({code:'SWAP_INELIGIBLE'});
  const dave=await addDave();
  expect((await swaps.listOpen(dave.user)).map(request=>String(request.id))).toEqual([String(r.id)]);
});
