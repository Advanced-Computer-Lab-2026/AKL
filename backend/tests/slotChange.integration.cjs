/**
 * Slot-change requests, staff side (Reqs 43-48), against a real replica set: scoping, search and
 * filters, the comparison, and the transactional approval (seats, schedule, concurrency).
 *
 * Runs on a disposable MongoDB replica set from mongodb-memory-server (`npm run
 * test:slot-changes`). To use a replica set you already have, set INTEGRATION_MONGODB_URI to one
 * whose database name contains "integration-test": this suite empties every collection it can see.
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
const service = require("../src/services/slotChange.service");
const lifecycle = require("../src/services/advisingLifecycle.service");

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

const slot = (offering, term, type, groupNumber, day, startTime, endTime, maxCapacity, assignedCount = 0) => ({
  offering: offering._id,
  term: term._id,
  type,
  groupNumber,
  day,
  startTime,
  endTime,
  room: `R${groupNumber}`,
  maxCapacity,
  assignedCount,
  createdBy: term.createdBy,
});

/** Two advisors, two advising students (one each), two courses with several groups and a ready schedule each. */
const fixture = async () => {
  const coordinator = await makeUser("test.coordinator", E.Role.COORDINATOR);
  const mkAdvisor = (key) =>
    makeUser(key, E.Role.ADVISOR, {
      advisorProfile: { advisingStatus: E.AdvisingStatus.ACTIVE, addedAt: new Date(), addedBy: coordinator._id },
    });
  const [advisor1, advisor2] = [await mkAdvisor("test.advisor.one"), await mkAdvisor("test.advisor.two")];
  const mkStudent = (key, studentId, advisor) =>
    makeUser(key, E.Role.STUDENT, {
      studentProfile: {
        studentId,
        studentType: E.StudentType.ADVISING,
        faculty: "MET",
        major: "CS",
        currentSemester: 5,
        academicStanding: E.AcademicStanding.GOOD_ACADEMIC_STANDING,
        gpa: 2,
        studyGroup: "T1",
        advisingReason: E.AdvisingReason.FAILED_COURSES,
        advisorHistory: [{ advisor: advisor._id, assignedAt: new Date(), assignedBy: coordinator._id }],
      },
    });
  const student1 = await mkStudent("sara.one", "64-12345", advisor1);
  const student2 = await mkStudent("omar.two", "64-54321", advisor2);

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
  const mkCourse = (code, name, lectureHours, tutorialHours) =>
    M.Course.create({
      code,
      name,
      lectureHours,
      tutorialHours,
      labHours: 0,
      courseType: E.CourseType.CORE,
      majors: ["CS"],
      recommendedSemester: 5,
      offeringSeasons: [term.season],
      createdBy: coordinator._id,
    });
  const [courseA, courseB] = [await mkCourse("TST 101", "Alpha Systems", 2, 2), await mkCourse("TST 202", "Beta Methods", 2, 0)];
  const mkOffering = (course) =>
    M.CourseOffering.create({
      course: course._id,
      term: term._id,
      eligibleGroups: [{ major: "CS", semester: 5 }],
      publicationStatus: E.PublicationStatus.PUBLISHED,
      createdBy: coordinator._id,
    });
  const [offeringA, offeringB] = [await mkOffering(courseA), await mkOffering(courseB)];

  const S = (offering, type, group, day, from, to, cap, assigned) => slot(offering, term, type, group, day, from, to, cap, assigned);
  const [aL1, aL2, aL3, aL4, aT1, aT2, bL1, bL2] = await M.SlotGroup.create([
    S(offeringA, "LECTURE", 1, "SATURDAY", "08:15", "09:45", 30, 2), // both students hold it
    S(offeringA, "LECTURE", 2, "SUNDAY", "08:15", "09:45", 30, 0), // clashes with student 1's B lecture
    S(offeringA, "LECTURE", 3, "TUESDAY", "10:00", "11:30", 1, 1), // full
    S(offeringA, "LECTURE", 4, "THURSDAY", "12:00", "13:30", 1, 0), // exactly one seat left
    S(offeringA, "TUTORIAL", 1, "MONDAY", "10:00", "11:30", 30, 1),
    S(offeringA, "TUTORIAL", 2, "WEDNESDAY", "10:00", "11:30", 30, 0),
    S(offeringB, "LECTURE", 1, "SUNDAY", "08:30", "10:00", 30, 2),
    S(offeringB, "LECTURE", 2, "THURSDAY", "08:15", "09:45", 30, 0),
  ]);

  const mkSchedule = (student, withTutorial) =>
    M.Schedule.create({
      student: student._id,
      term: term._id,
      scheduleType: E.ScheduleType.ADVISING,
      workflowStatus: E.AdvisingWorkflowStatus.READY_FOR_STUDENT_REVIEW,
      entries: [
        { offering: offeringA._id, course: courseA._id, lectureSlot: aL1._id, ...(withTutorial && { tutorialSlot: aT1._id }) },
        { offering: offeringB._id, course: courseB._id, lectureSlot: bL1._id },
      ],
      reservedSlots: [aL1._id, bL1._id, ...(withTutorial ? [aT1._id] : [])],
      createdBy: coordinator._id,
    });
  const [schedule1, schedule2] = [await mkSchedule(student1, true), await mkSchedule(student2, false)];

  const ask = (student, schedule, course, offering, slotType, currentSlot, extra = {}) =>
    M.SlotChangeRequest.create({
      student: student._id,
      term: term._id,
      schedule: schedule._id,
      course: course._id,
      offering: offering._id,
      slotType,
      currentSlot: currentSlot._id,
      statusUpdatedAt: new Date(),
      ...extra,
    });
  const r1 = await ask(student1, schedule1, courseA, offeringA, "LECTURE", aL1, { note: "I would like a Sunday group" });
  const r2 = await ask(student2, schedule2, courseA, offeringA, "LECTURE", aL1);
  const r3 = await ask(student1, schedule1, courseA, offeringA, "TUTORIAL", aT1);

  return {
    coordinator, advisor1, advisor2, student1, student2, term, courseA, courseB,
    slots: { aL1, aL2, aL3, aL4, aT1, aT2, bL1, bL2 },
    schedule1, schedule2, r1, r2, r3, ask, offeringA, offeringB,
  };
};

test("student-created requests can be approved in the staff API and read back with the student's response and replacement", async () => {
  await M.SlotChangeRequest.deleteMany({ student: f.student1._id });
  const submitted = await request(app).post("/api/schedules/me/change-requests").set(auth(f.student1)).send({
    courseId: String(f.courseB._id), componentType: "LECTURE", currentSlotId: String(f.slots.bL1._id), preferenceNote: "Thursday please",
  });
  expect(submitted.status).toBe(201);
  const requestId = submitted.body.data._id;
  const detail = await request(app).get(`/api/slot-change-requests/${requestId}`).set(auth(f.advisor1));
  expect(detail.status).toBe(200);
  expect(detail.body.data).toMatchObject({ slotType: "LECTURE", note: "Thursday please" });
  const decision = await request(app).post(`/api/slot-change-requests/${requestId}/decision`).set(auth(f.advisor1)).send({
    decision: "APPROVED", replacementSlotId: String(f.slots.bL2._id), note: "Thursday approved",
  });
  expect(decision.status).toBe(200);
  const history = await request(app).get("/api/schedules/me/change-requests").set(auth(f.student1));
  expect(history.status).toBe(200);
  expect(history.body.data.requests.find(item => item._id === requestId)).toMatchObject({
    componentType: "LECTURE", response: "Thursday approved", status: "APPROVED", replacementSlot: { _id: String(f.slots.bL2._id) },
  });
  expect((await M.Schedule.findById(f.schedule1._id)).workflowStatus).toBe(E.AdvisingWorkflowStatus.READY_FOR_STUDENT_REVIEW);
});

test("the schedule review endpoints retain staff advisor scoping", async () => {
  const decision = await request(app).post(`/api/schedule-change-requests/${f.r1._id}/decision`).set(auth(f.advisor2)).send({ status: "REJECTED", response: "Not my student" });
  expect(decision.status).toBe(404);
  const list = await request(app).get(`/api/students/${f.student1._id}/schedule/change-requests`).set(auth(f.advisor2));
  expect(list.status).toBe(404);
  expect((await M.SlotChangeRequest.findById(f.r1._id)).status).toBe("PENDING");
});

test("canonical staff requests can be rejected in the student schedule review UI without losing another pending request", async () => {
  const decision = await request(app).post(`/api/schedule-change-requests/${f.r1._id}/decision`).set(auth(f.advisor1)).send({ status: "REJECTED", response: "Keep the lecture" });
  expect(decision.status).toBe(200);
  expect((await M.SlotChangeRequest.findById(f.r1._id)).responseNote).toBe("Keep the lecture");
  expect((await M.SlotChangeRequest.findById(f.r3._id)).status).toBe("PENDING");
  expect((await M.Schedule.findById(f.schedule1._id)).workflowStatus).toBe(E.AdvisingWorkflowStatus.CHANGE_REQUEST_PENDING);
});

beforeEach(async () => {
  await Promise.all(Object.values(M).map((model) => model.deleteMany({})));
  f = await fixture();
});

const seatsOf = async (slotDoc) => (await M.SlotGroup.findById(slotDoc._id)).assignedCount;
const rejects = (promise, code) => expect(promise).rejects.toMatchObject({ code });

test("an Advisor sees only the requests of the students they advise; a Coordinator sees all", async () => {
  const [one, two, all] = await Promise.all([
    service.list(f.advisor1, { page: 1, limit: 20 }),
    service.list(f.advisor2, { page: 1, limit: 20 }),
    service.list(f.coordinator, { page: 1, limit: 20 }),
  ]);
  expect(one.data.map((r) => r.student.studentId).sort()).toEqual(["64-12345", "64-12345"]);
  expect(one.meta.total).toBe(2);
  expect(two.data.map((r) => r.id)).toEqual([String(f.r2._id)]);
  expect(all.meta.total).toBe(3);
  expect(all.meta.counts).toEqual({ all: 3, pending: 3 });
  expect(all.meta.options.courses.map((c) => c.code)).toEqual(["TST 101"]);
  // Only a Coordinator gets the Advisor dropdown.
  expect(all.meta.options.advisors.map((a) => a.fullName)).toEqual(["Test Advisor One", "Test Advisor Two"]);
  expect(one.meta.options.advisors).toBeNull();
  expect(all.data[0].advisor).toMatchObject({ fullName: expect.any(String) });
  // Another advisor's request is not even revealed.
  await rejects(service.detail(f.advisor2, String(f.r1._id)), "REQUEST_NOT_FOUND");
  await rejects(service.decide(f.advisor2, String(f.r1._id), { decision: "REJECTED" }), "REQUEST_NOT_FOUND");
});

test("search by student ID, name or course code, and every filter combines", async () => {
  const ids = async (query) => (await service.list(f.coordinator, { page: 1, limit: 20, ...query })).data.map((r) => r.id);
  expect(await ids({ q: "64-12345" })).toHaveLength(2);
  expect(await ids({ q: "6412345" })).toHaveLength(2);
  expect(await ids({ q: "sara" })).toHaveLength(2);
  expect(await ids({ q: "OMAR two" })).toEqual([String(f.r2._id)]);
  expect(await ids({ q: "tst101" })).toHaveLength(3);
  expect(await ids({ q: "TST 202" })).toEqual([]);
  expect(await ids({ q: "(.*" })).toEqual([]);
  expect(await ids({ advisor: String(f.advisor2._id) })).toEqual([String(f.r2._id)]);
  expect(await ids({ course: String(f.courseA._id), status: "PENDING" })).toHaveLength(3);
  expect(await ids({ status: "APPROVED" })).toEqual([]);
  expect(await ids({ q: "sara", advisor: String(f.advisor2._id) })).toEqual([]);
  const tomorrow = new Date(Date.now() + 86400000).toISOString();
  expect(await ids({ from: tomorrow })).toEqual([]);
  expect(await ids({ to: tomorrow })).toHaveLength(3);
  // An Advisor choosing someone else's advisor id finds nothing.
  expect((await service.list(f.advisor1, { page: 1, limit: 20, advisor: String(f.advisor2._id) })).data).toEqual([]);
});

test("pending requests come first, and a page past the end is clamped", async () => {
  await service.decide(f.coordinator, String(f.r3._id), { decision: "REJECTED", note: "Tutorial is fixed" });
  const { data } = await service.list(f.coordinator, { page: 1, limit: 20 });
  expect(data.map((r) => r.status)).toEqual(["PENDING", "PENDING", "REJECTED"]);
  const clamped = await service.list(f.coordinator, { page: 9, limit: 2 });
  expect(clamped.meta).toMatchObject({ page: 2, totalPages: 2, total: 3 });
  expect(clamped.data).toHaveLength(1);
});

test("the comparison shows the current slot, seats left and every clash", async () => {
  const { comparison, canDecide, scheduleStatus } = await service.detail(f.advisor1, String(f.r1._id));
  expect(canDecide).toBe(true);
  expect(scheduleStatus).toBe("READY_FOR_STUDENT_REVIEW");
  expect(comparison.canApprove).toBe(true);
  expect(comparison.current).toMatchObject({ groupNumber: 1, day: "SATURDAY", seatsLeft: 28 });
  const byGroup = Object.fromEntries(comparison.alternatives.map((a) => [a.groupNumber, a]));
  expect(Object.keys(byGroup)).toEqual(["2", "3", "4"]);
  expect(byGroup[2]).toMatchObject({ isSelectable: false, problem: { code: "SLOT_CLASH" } });
  expect(byGroup[2].clashes).toEqual([expect.objectContaining({ courseCode: "TST 202", day: "SUNDAY" })]);
  expect(byGroup[3]).toMatchObject({ seatsLeft: 0, isSelectable: false, problem: { code: "SLOT_FULL" } });
  expect(byGroup[4]).toMatchObject({ seatsLeft: 1, isSelectable: true, problem: null });
  // A tutorial request compares tutorials only.
  const tutorial = await service.detail(f.coordinator, String(f.r3._id));
  expect(tutorial.comparison.alternatives.map((a) => a.type)).toEqual(["TUTORIAL"]);
});

test("approval moves the student: seats, schedule, request, log and notification change together", async () => {
  const before = { l1: await seatsOf(f.slots.aL1), l4: await seatsOf(f.slots.aL4) };
  const decided = await service.decide(f.advisor1, String(f.r1._id), {
    decision: "APPROVED",
    replacementSlotId: String(f.slots.aL4._id),
    note: "Moved to Thursday",
  });
  expect(decided).toMatchObject({ status: "APPROVED", responseNote: "Moved to Thursday", canDecide: false, comparison: null });
  expect(decided.replacementSlot).toMatchObject({ groupNumber: 4, day: "THURSDAY" });
  expect(decided.decidedBy).toBe("Test Advisor One");

  expect(await seatsOf(f.slots.aL1)).toBe(before.l1 - 1);
  expect(await seatsOf(f.slots.aL4)).toBe(before.l4 + 1);
  const schedule = await M.Schedule.findById(f.schedule1._id);
  expect(String(schedule.entries[0].lectureSlot)).toBe(String(f.slots.aL4._id));
  expect(schedule.workflowStatus).toBe("READY_FOR_STUDENT_REVIEW");
  expect(schedule.reservedSlots.map(String)).toContain(String(f.slots.aL4._id));
  expect(schedule.reservedSlots.map(String)).not.toContain(String(f.slots.aL1._id));
  // The other student still holds the old slot.
  expect(String((await M.Schedule.findById(f.schedule2._id)).entries[0].lectureSlot)).toBe(String(f.slots.aL1._id));

  expect(await M.ActivityLog.countDocuments({ action: "SLOT_CHANGE_APPROVED", entityId: f.r1._id })).toBe(1);
  const note = await M.Notification.findOne({ recipient: f.student1._id, type: "SLOT_CHANGE_DECIDED" });
  expect(note.message).toContain("approved");
  await rejects(service.decide(f.coordinator, String(f.r1._id), { decision: "REJECTED" }), "REQUEST_ALREADY_DECIDED");
});

test("an older schedule without recorded held seats still gives its old seat back", async () => {
  await M.Schedule.updateOne({ _id: f.schedule1._id }, { $set: { reservedSlots: [] } });
  await service.decide(f.advisor1, String(f.r1._id), {
    decision: "APPROVED",
    replacementSlotId: String(f.slots.aL4._id),
  });
  expect(await seatsOf(f.slots.aL1)).toBe(1);
  expect(await seatsOf(f.slots.aL4)).toBe(1);
  const held = (await M.Schedule.findById(f.schedule1._id)).reservedSlots.map(String);
  expect(held).toContain(String(f.slots.aL4._id));
  expect(held).not.toContain(String(f.slots.aL1._id));
});

test("approval is revalidated: full slots, clashes and wrong slots change nothing", async () => {
  const snapshot = async () => ({
    seats: (await M.SlotGroup.find().sort({ _id: 1 })).map((s) => s.assignedCount),
    entries: JSON.stringify((await M.Schedule.findById(f.schedule1._id)).entries),
  });
  const before = await snapshot();
  const approve = (slotDoc) =>
    service.decide(f.advisor1, String(f.r1._id), { decision: "APPROVED", replacementSlotId: String(slotDoc._id) });

  await rejects(approve(f.slots.aL3), "SLOT_FULL");
  await rejects(approve(f.slots.aL2), "SLOT_CLASH");
  await rejects(approve(f.slots.aL1), "SAME_SLOT");
  await rejects(approve(f.slots.aT2), "INVALID_REPLACEMENT"); // a tutorial for a lecture request
  await rejects(approve(f.slots.bL2), "INVALID_REPLACEMENT"); // another course's group
  await rejects(service.decide(f.advisor1, String(f.r1._id), { decision: "APPROVED" }), "INVALID_REPLACEMENT");
  expect(await snapshot()).toEqual(before);
  expect((await M.SlotChangeRequest.findById(f.r1._id)).status).toBe("PENDING");
});

test("two requests racing for the last seat: exactly one is approved", async () => {
  const results = await Promise.allSettled([
    service.decide(f.advisor1, String(f.r1._id), { decision: "APPROVED", replacementSlotId: String(f.slots.aL4._id) }),
    service.decide(f.advisor2, String(f.r2._id), { decision: "APPROVED", replacementSlotId: String(f.slots.aL4._id) }),
  ]);
  expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
  const failed = results.find((r) => r.status === "rejected");
  expect(failed.reason).toMatchObject({ code: "SLOT_FULL" });
  expect(await seatsOf(f.slots.aL4)).toBe(1); // never above maxCapacity
  expect(await seatsOf(f.slots.aL1)).toBe(1); // only the winner left it
  expect(await M.SlotChangeRequest.countDocuments({ status: "APPROVED" })).toBe(1);
  expect(await M.SlotChangeRequest.countDocuments({ status: "PENDING" })).toBe(2);
});

test("deciding the same request twice at once applies it once", async () => {
  const decide = () =>
    service.decide(f.coordinator, String(f.r1._id), { decision: "APPROVED", replacementSlotId: String(f.slots.aL4._id) });
  const results = await Promise.allSettled([decide(), decide()]);
  expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
  expect(await seatsOf(f.slots.aL4)).toBe(1);
  expect(await seatsOf(f.slots.aL1)).toBe(1);
});

test("rejection leaves seats and schedule alone and keeps the note", async () => {
  const decided = await service.decide(f.coordinator, String(f.r1._id), { decision: "REJECTED", note: "Group 1 is fixed" });
  expect(decided).toMatchObject({ status: "REJECTED", responseNote: "Group 1 is fixed", replacementSlot: null });
  expect(await seatsOf(f.slots.aL1)).toBe(2);
  expect(String((await M.Schedule.findById(f.schedule1._id)).entries[0].lectureSlot)).toBe(String(f.slots.aL1._id));
  expect((await M.Notification.findOne({ recipient: f.student1._id })).message).toContain("rejected");
});

test("approval is refused once the schedule is no longer ready for review, but rejection still works", async () => {
  await M.Schedule.updateOne({ _id: f.schedule1._id }, { $set: { workflowStatus: E.AdvisingWorkflowStatus.PROCESSED } });
  const detail = await service.detail(f.advisor1, String(f.r1._id));
  expect(detail.comparison.canApprove).toBe(false);
  expect(detail.comparison.approveBlock.code).toBe("SLOT_CHANGE_CLOSED");
  expect(detail.comparison.alternatives.every((a) => !a.isSelectable)).toBe(true);
  await rejects(
    service.decide(f.advisor1, String(f.r1._id), { decision: "APPROVED", replacementSlotId: String(f.slots.aL4._id) }),
    "SLOT_CHANGE_CLOSED",
  );
  expect((await service.decide(f.advisor1, String(f.r1._id), { decision: "REJECTED" })).status).toBe("REJECTED");
});

test("a request whose slot already left the schedule can only be rejected", async () => {
  await M.Schedule.updateOne(
    { _id: f.schedule1._id, "entries.offering": f.offeringA._id },
    { $set: { "entries.$.lectureSlot": f.slots.aL4._id } },
  );
  const detail = await service.detail(f.advisor1, String(f.r1._id));
  expect(detail.comparison.approveBlock.code).toBe("SLOT_NOT_IN_SCHEDULE");
  await rejects(
    service.decide(f.advisor1, String(f.r1._id), { decision: "APPROVED", replacementSlotId: String(f.slots.aL2._id) }),
    "SLOT_NOT_IN_SCHEDULE",
  );
});

test("pending requests block processing until they are decided", async () => {
  const codes = async () => (await lifecycle.issues(f.advisor1, String(f.student1._id))).issues.map((i) => i.code);
  expect(await codes()).toContain("SLOT_CHANGE_PENDING");
  await service.decide(f.coordinator, String(f.r1._id), { decision: "REJECTED" });
  expect(await codes()).toContain("SLOT_CHANGE_PENDING"); // r3 is still open
  await service.decide(f.coordinator, String(f.r3._id), { decision: "REJECTED" });
  expect(await codes()).not.toContain("SLOT_CHANGE_PENDING");
});

test("a second open request for the same slot is refused by the database", async () => {
  await expect(f.ask(f.student1, f.schedule1, f.courseA, f.offeringA, "LECTURE", f.slots.aL1)).rejects.toMatchObject({ code: 11000 });
});

test("HTTP: access rules, validation and a full decision", async () => {
  const get = (user, path = "") => request(app).get(`/api/slot-change-requests${path}`).set(auth(user));
  expect((await get(f.advisor1)).status).toBe(200);
  expect((await get(f.coordinator)).body.meta.total).toBe(3);
  expect((await get(f.student1)).status).toBe(403);
  expect((await request(app).get("/api/slot-change-requests")).status).toBe(401);
  const admin = await makeUser("test.admin", E.Role.ADMINISTRATOR);
  expect((await get(admin)).status).toBe(403);
  expect((await get(f.advisor1, "?status=MAYBE")).status).toBe(400);
  expect((await get(f.advisor1, "/not-an-id")).status).toBe(400);
  expect((await get(f.advisor2, `/${f.r1._id}`)).status).toBe(404);

  const decide = (body, user = f.advisor1) =>
    request(app).post(`/api/slot-change-requests/${f.r1._id}/decision`).set(auth(user)).send(body);
  expect((await decide({ decision: "APPROVED" })).status).toBe(400);
  expect((await decide({ decision: "REJECTED", replacementSlotId: String(f.slots.aL4._id) })).status).toBe(400);
  expect((await decide({ decision: "APPROVED", replacementSlotId: String(f.slots.aL3._id) })).body.error.code).toBe("SLOT_FULL");
  const ok = await decide({ decision: "APPROVED", replacementSlotId: String(f.slots.aL4._id), note: "Done" });
  expect(ok.status).toBe(200);
  expect(ok.body.data).toMatchObject({ status: "APPROVED", responseNote: "Done" });
  expect((await decide({ decision: "REJECTED" })).status).toBe(409);
});
