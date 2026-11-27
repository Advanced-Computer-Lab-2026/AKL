/**
 * Req 60 against a real replica set: adding the bachelor project, its season, the eligibility gate,
 * and what a project does to the schedule (no allowance is usable, so its courses are extra
 * hours, at most two core and two humanities).
 *
 * Runs on a disposable MongoDB replica set from mongodb-memory-server (`npm run
 * test:bachelor-project`), or on one named by INTEGRATION_MONGODB_URI whose database name contains
 * "integration-test": this suite empties every collection it can see.
 */
require("./setupEnv");
const { test, before: beforeAll, after: afterAll, beforeEach } = require("node:test");
const { expect } = require("expect");
const mongoose = require("mongoose");
const request = require("supertest");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const M = require("../src/models");
const E = require("../src/models/enums");
const app = require("../src/app");
const R = require("../src/services/extraHoursRules.service");
const extraHours = require("../src/services/extraHours.service");
const lifecycle = require("../src/services/advisingLifecycle.service");
const bachelor = require("../src/services/bachelorProject.service");
const { getCreditHours } = require("../src/services/creditHours.service");
const { recordTransaction } = require("../src/services/walletTransaction.service");
const { moveBachelorProjects } = require("../src/scripts/moveBachelorProjects");

let repl;
let f;

beforeAll(async () => {
  const uri = process.env.INTEGRATION_MONGODB_URI;
  if (uri) {
    if (!/integration-test/i.test(new URL(uri).pathname)) {
      throw new Error("INTEGRATION_MONGODB_URI must name a database containing 'integration-test'.");
    }
    await mongoose.connect(uri);
  } else {
    const { MongoMemoryReplSet } = require("mongodb-memory-server");
    repl = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
    await mongoose.connect(repl.getUri());
  }
  await Promise.all(Object.values(M).map((model) => model.init()));
});

afterAll(async () => {
  await mongoose.disconnect();
  if (repl) await repl.stop();
});

const auth = (user) => ({ Authorization: `Bearer ${jwt.sign({ sub: String(user._id) }, process.env.JWT_SECRET)}` });

const makeUser = async (key, role, extra = {}) =>
  new M.User({
    email: `${key}@${role === E.Role.STUDENT ? "student." : ""}guc.edu.eg`,
    fullName: key.replace(/\./g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
    role,
    isActive: true,
    passwordHash: await bcrypt.hash("Test-Pass-2026!", 4),
    ...extra,
  }).save();

const profile = (studentId, over = {}) => ({
  studentId,
  studentType: E.StudentType.ADVISING,
  faculty: "MET",
  major: "CS",
  currentSemester: 7,
  academicStanding: E.AcademicStanding.GOOD_ACADEMIC_STANDING,
  gpa: 2.2,
  studyGroup: "T1",
  advisingReason: E.AdvisingReason.FAILED_COURSES,
  ...over,
});

const fixture = async () => {
  const coordinator = await makeUser("test.coordinator", E.Role.COORDINATOR);
  const admin = await makeUser("test.admin", E.Role.ADMINISTRATOR);
  const advisor = await makeUser("test.advisor", E.Role.ADVISOR, {
    advisorProfile: { advisingStatus: E.AdvisingStatus.ACTIVE, addedAt: new Date(), addedBy: coordinator._id },
  });

  const now = Date.now();
  const term = await M.AcademicTerm.create({
    academicYear: "2026-2027",
    season: E.Season.WINTER,
    termStart: new Date(now - 86400000),
    termEnd: new Date(now + 120 * 86400000),
    teachingStart: new Date(now),
    teachingEnd: new Date(now + 90 * 86400000),
    advisingDeadline: new Date(now + 30 * 86400000),
    swapDeadline: new Date(now + 30 * 86400000),
    createdBy: coordinator._id,
  });

  const mk = (code, name, semester, over = {}) =>
    M.Course.create({
      code,
      name,
      lectureHours: 2,
      tutorialHours: 2,
      labHours: 0,
      courseType: E.CourseType.CORE,
      majors: ["CS"],
      recommendedSemester: semester,
      offeringSeasons: [E.Season.WINTER],
      createdBy: coordinator._id,
      ...over,
    });
  // What the eligibility rule needs: semesters 1-6 and the English courses.
  const done = [
    await mk("CSEN 101", "Intro", 1),
    await mk("CSEN 301", "Data Bases", 5),
    await mk("AS 102", "English for Academic Purposes", 1, { majors: ["CS", "DMET"] }),
    await mk("SM 101", "Scientific Methods", 2, { majors: ["CS", "DMET"] }),
    await mk("CPS 402", "Communication", 3, { majors: ["CS", "DMET"] }),
    await mk("RPW 401", "Research Paper Writing", 4, { majors: ["CS", "DMET"] }),
  ];
  // What a bachelor student could take this term: semester 7 courses, offered and published.
  const open = {};
  for (const [key, code, name, over] of [
    ["core1", "CSEN 701", "Embedded Systems", {}],
    ["core2", "CSEN 702", "Microprocessors", {}],
    ["core3", "CSEN 703", "Algorithms", {}],
    ["german", "DE 707", "German 5", {}],
    ["seminar", "CSEN 7152", "Seminar", {}],
    ["pm", "HUMA 1001", "Project Management", { courseType: E.CourseType.HUMA }],
  ]) {
    const course = await mk(code, name, 7, over);
    const offering = await M.CourseOffering.create({
      course: course._id,
      term: term._id,
      eligibleGroups: [{ major: "CS", semester: 7 }],
      publicationStatus: E.PublicationStatus.PUBLISHED,
      createdBy: coordinator._id,
    });
    open[key] = { course, offering, entry: { offering: String(offering._id) } };
  }

  const student = async (key, id, over, passed) => {
    const user = await makeUser(key, E.Role.STUDENT, {
      studentProfile: profile(id, { ...over, advisorHistory: [{ advisor: advisor._id, assignedAt: new Date(), assignedBy: coordinator._id }] }),
    });
    for (const course of passed) {
      await M.CourseEnrollment.create({ student: user._id, course: course._id, term: term._id, status: "PASSED", creditHours: 4, results: [] });
    }
    return user;
  };

  return {
    coordinator, admin, advisor, term, open, done,
    eligible: await student("eligible.one", "64-20001", {}, done),
    other: await student("eligible.two", "64-20002", {}, done),
    ineligible: await student("not.eligible", "64-20003", {}, done.slice(0, 2)),
    probation: await student("on.probation", "64-20004", { academicStanding: E.AcademicStanding.PROBATION }, done),
  };
};

beforeEach(async () => {
  await Promise.all(Object.values(M).map((model) => model.deleteMany({})));
  f = await fixture();
});

const scheduleOf = (student) => M.Schedule.findOne({ student: student._id, term: f.term._id });
const projectOf = async (student) => (await M.User.findById(student._id).lean()).studentProfile.bachelorProject;
/** Makes Spring 2026-2027 the term in progress, with a published offering of each course given. */
const startSpring = async (...courses) => {
  const now = Date.now();
  const spring = await M.AcademicTerm.create({
    academicYear: "2026-2027",
    season: E.Season.SPRING,
    termStart: new Date(now - 3600000),
    termEnd: new Date(now + 200 * 86400000),
    teachingStart: new Date(now),
    teachingEnd: new Date(now + 90 * 86400000),
    advisingDeadline: new Date(now + 30 * 86400000),
    swapDeadline: new Date(now + 30 * 86400000),
    createdBy: f.coordinator._id,
  });
  const entries = [];
  for (const course of courses) {
    await M.Course.updateOne({ _id: course._id }, { $addToSet: { offeringSeasons: E.Season.SPRING } });
    const offering = await M.CourseOffering.create({
      course: course._id,
      term: spring._id,
      eligibleGroups: [{ major: "CS", semester: 7 }],
      publicationStatus: E.PublicationStatus.PUBLISHED,
      createdBy: f.coordinator._id,
    });
    entries.push({ offering: String(offering._id) });
  }
  return { spring, entries };
};
const rejects = (promise, code) => expect(promise).rejects.toMatchObject({ code });
const draft = (student, ...keys) => lifecycle.saveDraft(f.advisor, String(student._id), keys.map((k) => f.open[k].entry));
const issueCodes = async (student) => (await lifecycle.issues(f.advisor, String(student._id))).issues.map((i) => i.code);

test("an eligible student gets the project with its season, and a draft to hold it", async () => {
  expect(await scheduleOf(f.eligible)).toBeNull();
  const before = await bachelor.getBachelorProject(f.advisor, String(f.eligible._id));
  expect(before).toMatchObject({
    project: null,
    editBlock: null,
    options: [
      { season: "WINTER", academicYear: "2026-2027", isThisTerm: true, canChoose: true },
      { season: "SPRING", academicYear: "2026-2027", isThisTerm: false, canChoose: true },
    ],
    limits: { maxCore: 2, maxHumanities: 2 },
  });
  expect(before.eligibility.isEligible).toBe(true);

  const after = await bachelor.setBachelorProject(f.advisor, String(f.eligible._id), "WINTER");
  expect(after.project).toMatchObject({ season: "WINTER", academicYear: "2026-2027", timing: "THIS_TERM" });
  expect(after.workflowStatus).toBe("DRAFT");
  const schedule = await scheduleOf(f.eligible);
  expect(schedule).toMatchObject({ scheduleType: "ADVISING", workflowStatus: "DRAFT" });
  const saved = await projectOf(f.eligible);
  expect(saved).toMatchObject({ season: "WINTER", academicYear: "2026-2027" });
  expect(String(saved.addedBy)).toBe(String(f.advisor._id));
  expect(await M.ActivityLog.countDocuments({ action: "BACHELOR_PROJECT_SET", entityId: schedule._id })).toBe(1);
});

test("the season can be changed; choosing the same one changes and logs nothing", async () => {
  const id = String(f.eligible._id);
  await bachelor.setBachelorProject(f.advisor, id, "WINTER");
  await bachelor.setBachelorProject(f.coordinator, id, "WINTER");
  expect(await M.ActivityLog.countDocuments({ action: "BACHELOR_PROJECT_SET" })).toBe(1);
  const changed = await bachelor.setBachelorProject(f.coordinator, id, "SPRING");
  expect(changed.project.season).toBe("SPRING");
  const logs = await M.ActivityLog.find({ action: "BACHELOR_PROJECT_SET" }).sort({ createdAt: 1 });
  expect(logs.map((l) => l.details.season)).toEqual(["WINTER", "SPRING"]);
  expect(logs[1].details.previous).toBe("WINTER");
});

test("a student who isn't eligible can't get it, and is told why", async () => {
  const error = await bachelor.setBachelorProject(f.advisor, String(f.ineligible._id), "WINTER").catch((e) => e);
  expect(error).toMatchObject({ code: "NOT_ELIGIBLE", statusCode: 409 });
  expect(error.message).toMatch(/not eligible/);
  expect(error.message).toMatch(/English not complete/);
  expect(await scheduleOf(f.ineligible)).toBeNull();
});

test("this term's project can only change while the schedule is a draft", async () => {
  const id = String(f.eligible._id);
  await bachelor.setBachelorProject(f.advisor, id, "WINTER");
  for (const status of ["READY_FOR_STUDENT_REVIEW", "PROCESSED", "PENDING_APPROVAL"]) {
    await M.Schedule.updateOne({ student: f.eligible._id }, { $set: { workflowStatus: status } });
    await rejects(bachelor.setBachelorProject(f.advisor, id, "SPRING"), "INVALID_WORKFLOW_STATE");
    await rejects(bachelor.removeBachelorProject(f.advisor, id), "INVALID_WORKFLOW_STATE");
    const view = await bachelor.getBachelorProject(f.advisor, id);
    // This term already has the project, so neither term can be chosen and it can't be removed.
    expect(view).toMatchObject({ canRemove: false, project: { season: "WINTER", timing: "THIS_TERM" } });
    expect(view.options.map((o) => o.canChoose)).toEqual([false, false]);
    expect(view.editBlock).toMatch(/this term's bachelor project/i);
  }
  await M.Schedule.updateOne({ student: f.eligible._id }, { $set: { workflowStatus: "REOPENED" } });
  expect((await bachelor.setBachelorProject(f.advisor, id, "SPRING")).project.season).toBe("SPRING");
  // Moving it out leaves the status alone; taking it this term makes the reopened schedule a draft.
  expect((await scheduleOf(f.eligible)).workflowStatus).toBe("REOPENED");
  await bachelor.setBachelorProject(f.advisor, id, "WINTER");
  expect((await scheduleOf(f.eligible)).workflowStatus).toBe("DRAFT");
});

test("removing it frees the allowance again, and there must be one to remove", async () => {
  const id = String(f.eligible._id);
  await rejects(bachelor.removeBachelorProject(f.advisor, id), "NO_BACHELOR_PROJECT");
  await bachelor.setBachelorProject(f.advisor, id, "WINTER");
  const removed = await bachelor.removeBachelorProject(f.advisor, id);
  expect(removed.project).toBeNull();
  expect(await projectOf(f.eligible)).toBeUndefined();
  expect(await M.ActivityLog.countDocuments({ action: "BACHELOR_PROJECT_REMOVED" })).toBe(1);
  await rejects(bachelor.removeBachelorProject(f.advisor, id), "NO_BACHELOR_PROJECT");
});

test("a later term is only recorded: this term keeps its hours, courses and messages", async () => {
  const id = String(f.eligible._id);
  const saved = await bachelor.setBachelorProject(f.advisor, id, "SPRING");
  expect(saved.project).toMatchObject({ season: "SPRING", academicYear: "2026-2027", timing: "UPCOMING" });
  // No draft is made just to hold a later term's project; the change is logged on the student.
  expect(await scheduleOf(f.eligible)).toBeNull();
  const log = await M.ActivityLog.findOne({ action: "BACHELOR_PROJECT_SET" });
  expect(log.entityType).toBe("users");
  expect(String(log.entityId)).toBe(id);

  expect(await getCreditHours(f.advisor, id)).toMatchObject({ allowed: 28 });
  expect((await getCreditHours(f.advisor, id)).bachelorProject).toBeUndefined();
  // Three core courses: fine this term, since the project's course mix doesn't apply yet.
  await draft(f.eligible, "core1", "core2", "core3");
  const codes = await issueCodes(f.eligible);
  expect(codes.filter((code) => code === "HOUR_LIMIT" || code.startsWith("BACHELOR_"))).toEqual([]);
  const view = await request(app).get(`/api/students/${id}/schedule`).set(auth(f.advisor));
  expect(view.body.data.bachelorProject).toMatchObject({ season: "SPRING", isThisTerm: false });
  const options = await request(app).get(`/api/extra-hours/students/${id}/options`).set(auth(f.advisor));
  expect(options.body.data.allowance).toMatchObject({ standard: 28, hasBachelorProject: false });
});

test("a processed schedule still allows planning a later term, but not taking the project now", async () => {
  const id = String(f.eligible._id);
  await draft(f.eligible, "core1");
  await M.Schedule.updateOne({ student: f.eligible._id }, { $set: { workflowStatus: "PROCESSED" } });
  const before = await bachelor.getBachelorProject(f.advisor, id);
  expect(before.options.map((o) => [o.season, o.canChoose])).toEqual([["WINTER", false], ["SPRING", true]]);
  await rejects(bachelor.setBachelorProject(f.advisor, id, "WINTER"), "INVALID_WORKFLOW_STATE");

  const planned = await bachelor.setBachelorProject(f.advisor, id, "SPRING");
  expect(planned).toMatchObject({ canRemove: true, project: { timing: "UPCOMING" } });
  expect((await scheduleOf(f.eligible)).workflowStatus).toBe("PROCESSED");
  expect((await bachelor.removeBachelorProject(f.advisor, id)).project).toBeNull();
  expect((await scheduleOf(f.eligible)).workflowStatus).toBe("PROCESSED");
});

test("moving this term's project to a later term gives this term its allowance back", async () => {
  const id = String(f.eligible._id);
  await bachelor.setBachelorProject(f.advisor, id, "WINTER");
  expect(await getCreditHours(f.advisor, id)).toMatchObject({ allowed: 0 });
  await bachelor.setBachelorProject(f.advisor, id, "SPRING");
  expect(await getCreditHours(f.advisor, id)).toMatchObject({ allowed: 28 });
});

test("a project saved for Spring applies once Spring is the current term", async () => {
  const id = String(f.eligible._id);
  await bachelor.setBachelorProject(f.advisor, id, "SPRING");
  const { entries } = await startSpring(...["core1", "core2", "core3"].map((key) => f.open[key].course));

  // Before Spring has a schedule, the rules are already in force.
  expect(await getCreditHours(f.advisor, id)).toMatchObject({ allowed: 0, bachelorProject: { season: "SPRING" } });
  const carried = await bachelor.getBachelorProject(f.advisor, id);
  expect(carried).toMatchObject({ workflowStatus: "NOT_STARTED", project: { timing: "THIS_TERM" } });
  // Choosing it again makes the draft that holds a project-only schedule.
  expect((await bachelor.setBachelorProject(f.advisor, id, "SPRING")).workflowStatus).toBe("DRAFT");

  // Three core courses are refused on save; two are fine but over the limit of none.
  await rejects(lifecycle.saveDraft(f.advisor, id, entries), "BACHELOR_TOO_MANY_CORE");
  await lifecycle.saveDraft(f.advisor, id, entries.slice(0, 2));
  const codes = await issueCodes(f.eligible);
  expect(codes).toContain("HOUR_LIMIT");
  expect(codes).not.toContain("BACHELOR_TOO_MANY_CORE");
});

test("during Spring, Winter means next year, and last term's project no longer counts", async () => {
  const id = String(f.eligible._id);
  await bachelor.setBachelorProject(f.advisor, id, "WINTER");
  await startSpring();
  const past = await bachelor.getBachelorProject(f.advisor, id);
  expect(past).toMatchObject({ canRemove: true, project: { season: "WINTER", academicYear: "2026-2027", timing: "PAST" } });
  expect(await getCreditHours(f.advisor, id)).toMatchObject({ allowed: 28 });

  const next = await bachelor.setBachelorProject(f.advisor, id, "WINTER");
  expect(next.project).toMatchObject({ season: "WINTER", academicYear: "2027-2028", timing: "UPCOMING" });
  expect(await getCreditHours(f.advisor, id)).toMatchObject({ allowed: 28 });
});

test("in the project's term, courses need approved and settled extra hours", async () => {
  const id = String(f.eligible._id);
  expect(await getCreditHours(f.advisor, id)).toMatchObject({ allowed: 28 });
  await bachelor.setBachelorProject(f.advisor, id, "WINTER");
  expect(await getCreditHours(f.advisor, id)).toMatchObject({ allowed: 0, extra: 0, bachelorProject: { season: "WINTER" } });

  // A draft may be saved, but 4 hours are 4 hours over a limit of none.
  await draft(f.eligible, "core1");
  const { issues, hours } = await lifecycle.issues(f.advisor, id);
  expect(hours).toMatchObject({ total: 4, allowed: 0, extra: 0, limit: 0 });
  const limit = issues.find((i) => i.code === "HOUR_LIMIT");
  expect(limit.message).toMatch(/every other course is extra hours/);

  // Without the project the same course fits the allowance.
  await bachelor.removeBachelorProject(f.advisor, id);
  expect(await issueCodes(f.eligible)).not.toContain("HOUR_LIMIT");
});

test("at most two core courses and two humanities with the project", async () => {
  const id = String(f.eligible._id);
  await bachelor.setBachelorProject(f.advisor, id, "WINTER");
  await draft(f.eligible, "core1", "core2", "seminar", "pm");
  expect(await issueCodes(f.eligible)).not.toContain("BACHELOR_TOO_MANY_CORE");
  expect(await issueCodes(f.eligible)).not.toContain("BACHELOR_TOO_MANY_HUMANITIES");

  // More than two of either is refused on save.
  await rejects(draft(f.eligible, "core1", "core2", "core3"), "BACHELOR_TOO_MANY_CORE");
  await rejects(draft(f.eligible, "seminar", "pm", "german"), "BACHELOR_TOO_MANY_HUMANITIES");
  // The refused saves left the last saved draft as it was.
  expect(await issueCodes(f.eligible)).not.toContain("BACHELOR_TOO_MANY_CORE");

  // The same six courses are fine for a student with no project.
  await draft(f.other, "core1", "core2", "core3", "seminar", "pm", "german");
  const otherCodes = await issueCodes(f.other);
  expect(otherCodes).not.toContain("BACHELOR_TOO_MANY_CORE");
  expect(otherCodes).not.toContain("BACHELOR_TOO_MANY_HUMANITIES");
});

test("extra-hours requests with a project: no +3 cap, the same course mix, and the usual approval and payment", async () => {
  const id = String(f.eligible._id);
  await bachelor.setBachelorProject(f.advisor, id, "WINTER");
  const quote = async (...keys) => {
    const schedule = await scheduleOf(f.eligible);
    return R.quote(await M.User.findById(id), f.term, schedule, keys.map((k) => f.open[k].entry));
  };

  // Two core and two humanities are 16 hours, far above allowance + 3, and still quotable.
  const full = await quote("core1", "core2", "seminar", "pm");
  expect(full).toMatchObject({ requestedHours: 16, standardAllowance: 0, totalHours: 16, amountCents: 16 * 80000 });
  await rejects(quote("core1", "core2", "core3"), "BACHELOR_TOO_MANY_CORE");
  await rejects(quote("seminar", "pm", "german"), "BACHELOR_TOO_MANY_HUMANITIES");

  // Req 64: every course is extra hours, so a request leaving out a drafted course is refused,
  // and one covering them all charges each course for its own hours.
  const drafted = { ...(await scheduleOf(f.eligible)).toObject(), entries: [f.open.core1.entry] };
  const eligible = await M.User.findById(id);
  await rejects(R.quote(eligible, f.term, drafted, [f.open.seminar.entry]), "ALL_COURSES_REQUIRED");
  const both = await R.quote(eligible, f.term, drafted, [f.open.core1.entry, f.open.seminar.entry]);
  expect(both.items.map((i) => i.hours).reduce((a, b) => a + b, 0)).toBe(8);
  expect(both).toMatchObject({ requestedHours: 8, amountCents: 8 * 80000 });

  // The full flow: request, coordinator approval, wallet payment, then the hours are usable.
  await recordTransaction({ studentId: f.eligible._id, type: E.WalletTxType.REFUND_CREDIT, amount: "50000.00" });
  const created = await extraHours.create(f.advisor, {
    studentId: id,
    termId: String(f.term._id),
    entries: [f.open.core1.entry, f.open.seminar.entry],
    requestedHours: 8,
  });
  expect(created.amountCents).toBe(8 * 80000);
  expect(await getCreditHours(f.advisor, id)).toMatchObject({ allowed: 0, extra: 0, pendingExtra: 8 });
  await extraHours.decide(f.coordinator, created._id, { decision: "APPROVED", note: "Checked" });
  expect((await getCreditHours(f.advisor, id)).extra).toBe(0); // approval alone doesn't add hours
  await extraHours.settle(f.eligible, created._id, "WALLET");

  expect(await getCreditHours(f.advisor, id)).toMatchObject({ allowed: 0, extra: 8 });
  const { hours, issues } = await lifecycle.issues(f.advisor, id);
  expect(hours).toMatchObject({ total: 8, allowed: 0, extra: 8, limit: 8 });
  expect(issues.map((i) => i.code)).not.toContain("HOUR_LIMIT");
  expect((await projectOf(f.eligible)).season).toBe("WINTER");
});

test("a probation student may have the project but still can't get extra hours for other courses", async () => {
  const id = String(f.probation._id);
  await bachelor.setBachelorProject(f.advisor, id, "WINTER");
  const schedule = await scheduleOf(f.probation);
  await rejects(R.quote(await M.User.findById(id), f.term, schedule, [f.open.core1.entry]), "PROBATION_EXTRA_HOURS");
});

test("old choices saved on a schedule move to the student, once, without undoing newer changes", async () => {
  const addedAt = new Date("2026-11-01T10:00:00Z");
  const saveOld = async (student, season) => {
    const schedule = await M.Schedule.create({
      student: student._id,
      term: f.term._id,
      scheduleType: E.ScheduleType.ADVISING,
      workflowStatus: E.AdvisingWorkflowStatus.DRAFT,
      createdBy: f.advisor._id,
    });
    await M.Schedule.collection.updateOne(
      { _id: schedule._id },
      { $set: { bachelorProject: { season, addedBy: f.advisor._id, addedAt } } },
    );
  };
  const oldFields = () => M.Schedule.collection.countDocuments({ bachelorProject: { $exists: true } });

  await saveOld(f.eligible, "SPRING");
  // This one was removed with the new storage, so its old copy must not bring it back.
  await bachelor.setBachelorProject(f.advisor, String(f.other._id), "SPRING");
  await bachelor.removeBachelorProject(f.advisor, String(f.other._id));
  await saveOld(f.other, "WINTER");

  const preview = await moveBachelorProjects();
  expect(preview.map((r) => r.action).sort()).toEqual(["DROP", "MOVE"]);
  expect(await oldFields()).toBe(2);
  expect(await projectOf(f.eligible)).toBeUndefined();

  await moveBachelorProjects({ apply: true });
  expect(await projectOf(f.eligible)).toMatchObject({ season: "SPRING", academicYear: "2026-2027", addedAt });
  expect(await projectOf(f.other)).toBeUndefined();
  expect(await oldFields()).toBe(0);
  expect(await moveBachelorProjects({ apply: true })).toEqual([]);
});

test("HTTP: who may use it, validation, and the payloads", async () => {
  const id = f.eligible._id;
  const path = `/api/students/${id}/bachelor-project`;
  const call = (method, user) => request(app)[method](path).set(auth(user));

  const initial = await call("get", f.advisor);
  expect(initial.status).toBe(200);
  expect(initial.body.data.project).toBeNull();
  expect((await call("get", f.admin)).status).toBe(403);
  expect((await call("get", f.eligible)).status).toBe(403);
  expect((await request(app).get(path)).status).toBe(401);

  expect((await call("put", f.advisor).send({ season: "SUMMER" })).status).toBe(400);
  expect((await call("put", f.advisor).send({})).status).toBe(400);
  expect((await call("put", f.admin).send({ season: "WINTER" })).status).toBe(403);
  const bad = await request(app).put(`/api/students/${f.ineligible._id}/bachelor-project`).set(auth(f.advisor)).send({ season: "WINTER" });
  expect(bad.status).toBe(409);
  expect(bad.body.error.code).toBe("NOT_ELIGIBLE");

  const set = await call("put", f.coordinator).send({ season: "WINTER" });
  expect(set.status).toBe(200);
  expect(set.body.data.project.season).toBe("WINTER");
  expect((await call("delete", f.advisor)).body.data.project).toBeNull();
  expect((await call("delete", f.advisor)).body.error.code).toBe("NO_BACHELOR_PROJECT");
  expect((await request(app).get("/api/students/not-an-id/bachelor-project").set(auth(f.advisor))).status).toBe(400);
  expect((await request(app).get(`/api/students/${f.advisor._id}/bachelor-project`).set(auth(f.advisor))).body.error.code).toBe(
    "STUDENT_NOT_FOUND",
  );
});

test("the schedule view and the extra-hours options carry the project", async () => {
  const id = String(f.eligible._id);
  await bachelor.setBachelorProject(f.advisor, id, "WINTER");
  const view = await request(app).get(`/api/students/${id}/schedule`).set(auth(f.advisor));
  expect(view.body.data.bachelorProject).toMatchObject({ season: "WINTER", academicYear: "2026-2027", isThisTerm: true });
  const options = await request(app).get(`/api/extra-hours/students/${id}/options`).set(auth(f.advisor));
  expect(options.body.data.allowance).toMatchObject({ standard: 0, hasBachelorProject: true, probation: false });
});

test("a schedule with only the project can be marked ready and processed; the student hears of it and it is recorded", async () => {
  const id = String(f.eligible._id);
  await bachelor.setBachelorProject(f.advisor, id, "WINTER");
  // "Up to four courses" includes none: an empty schedule is fine with the project.
  expect(await issueCodes(f.eligible)).not.toContain("DRAFT_INCOMPLETE");

  await lifecycle.change(f.advisor, id, "ready");
  const ready = await M.Notification.findOne({ recipient: f.eligible._id, type: "ADVISING_SCHEDULE_READY_FOR_REVIEW" });
  expect(ready.message).toContain("with your bachelor project in Winter");
  // The student sees it on their own schedule once it is released.
  const released = await request(app).get("/api/schedules/me").set(auth(f.eligible));
  expect(released.body.data.bachelorProject).toMatchObject({ season: "WINTER", isThisTerm: true });

  await lifecycle.change(f.advisor, id, "process");
  const processed = await M.Notification.findOne({ recipient: f.eligible._id, type: "SCHEDULE_PROCESSED" });
  expect(processed.message).toContain("with your bachelor project in Winter");
  const schedule = await scheduleOf(f.eligible);
  expect(schedule.workflowStatus).toBe("PROCESSED");
  const log = await M.ActivityLog.findOne({ action: "SCHEDULE_PROCESS", entityId: schedule._id });
  expect(log.details.bachelorProject).toBe("WINTER");

  // Without the project an empty schedule is still refused.
  const without = await bachelor.setBachelorProject(f.advisor, String(f.other._id), "WINTER");
  expect(without.project.season).toBe("WINTER");
  await bachelor.removeBachelorProject(f.advisor, String(f.other._id));
  expect(await issueCodes(f.other)).toContain("DRAFT_INCOMPLETE");
});

test("eligibility is checked again: a student who stops being eligible can't move on until it is fixed", async () => {
  const id = String(f.eligible._id);
  await bachelor.setBachelorProject(f.advisor, id, "WINTER");
  expect(await issueCodes(f.eligible)).not.toContain("BACHELOR_NOT_ELIGIBLE");

  // A record changes after the project was added: RPW 401 is no longer a pass (it is being retaken).
  const rpw = f.done.find((course) => course.code === "RPW 401");
  await M.CourseEnrollment.updateOne({ student: f.eligible._id, course: rpw._id }, { $set: { status: "IN_PROGRESS" } });
  const { issues } = await lifecycle.issues(f.advisor, id);
  const issue = issues.find((i) => i.code === "BACHELOR_NOT_ELIGIBLE");
  expect(issue.category).toBe("BACHELOR_PROJECT");
  expect(issue.message).toMatch(/no longer eligible.*English not complete: RPW 401/);
  await rejects(lifecycle.change(f.advisor, id, "ready"), "BACHELOR_NOT_ELIGIBLE");

  // Drafting can go on, and removing the project clears the issue.
  await draft(f.eligible, "core1");
  await bachelor.removeBachelorProject(f.advisor, id);
  expect(await issueCodes(f.eligible)).not.toContain("BACHELOR_NOT_ELIGIBLE");
});

test("an English course missing from the catalogue blocks the project instead of being skipped", async () => {
  await M.Course.updateOne({ code: "RPW 401" }, { $set: { isAvailable: false } });
  const error = await bachelor.setBachelorProject(f.advisor, String(f.other._id), "WINTER").catch((e) => e);
  expect(error).toMatchObject({ code: "NOT_ELIGIBLE", statusCode: 409 });
  expect(error.message).toMatch(/RPW 401 is not in the catalogue for this major/);
  const { eligibility } = await bachelor.getBachelorProject(f.advisor, String(f.other._id));
  expect(eligibility.english.find((c) => c.code === "RPW 401")).toMatchObject({ isMissingFromCatalogue: true, isComplete: false });
});
