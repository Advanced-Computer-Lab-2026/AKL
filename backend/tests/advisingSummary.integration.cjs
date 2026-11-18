/**
 * Req 59 against a real replica set: the advising summary (advising reason, credit-hour
 * allowance, schedule status, bachelor-project eligibility) for each role.
 *
 * Runs on a disposable MongoDB replica set from mongodb-memory-server (`npm run
 * test:advising-summary`), or on one named by INTEGRATION_MONGODB_URI whose database name contains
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
  const removedAdvisor = await makeUser("test.removed", E.Role.ADVISOR, {
    advisorProfile: { advisingStatus: E.AdvisingStatus.REMOVED, addedAt: new Date(), addedBy: coordinator._id },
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

  const mk = (code, semester, over = {}) =>
    M.Course.create({
      code,
      name: `${code} name`,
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
  const core = [await mk("CSEN 101", 1), await mk("CSEN 202", 3), await mk("CSEN 301", 5), await mk("MATH 601", 6)];
  const english = [
    await mk("AS 102", 1, { majors: ["CS", "DMET"] }),
    await mk("SM 101", 2, { majors: ["CS", "DMET"] }),
    await mk("CPS 402", 3, { majors: ["CS", "DMET"] }),
    await mk("RPW 401", 4, { majors: ["CS", "DMET"] }),
  ];
  // Not part of the semesters 1-6 requirement for a CS student.
  await mk("DMET 301", 3, { majors: ["DMET"] });
  await mk("CSEN 8001", 8);
  await mk("CSEN ELEC", 5, { courseType: E.CourseType.ELECTIVE });
  await mk("CSEN 999", 2, { isAvailable: false });

  const student = async (key, id, over, grades) => {
    const user = await makeUser(key, E.Role.STUDENT, { studentProfile: profile(id, over) });
    for (const [course, status] of grades) {
      await M.CourseEnrollment.create({
        student: user._id,
        course: course._id,
        term: term._id,
        status,
        creditHours: 4,
        results: [],
      });
    }
    return user;
  };
  const passAll = [...core, ...english].map((c) => [c, "PASSED"]);
  const failFirst = (n) => [...core.slice(0, n).map((c) => [c, "FAILED"]), ...passAll.slice(n)];

  return {
    coordinator, admin, advisor, removedAdvisor, term, core, english,
    eligible: await student("eligible.one", "64-10001", {}, passAll),
    oneFailed: await student("one.failed", "64-10002", {}, failFirst(1)),
    threeFailed: await student("three.failed", "64-10003", {}, failFirst(3)),
    noRpw: await student("no.rpw", "64-10004", {}, passAll.map(([c, s]) => [c, c.code === "RPW 401" ? "FAILED" : s])),
    probation: await student("on.probation", "64-10005", { academicStanding: E.AcademicStanding.PROBATION, currentSemester: 5 }, passAll),
    gpaProbation: await student("gpa.probation", "64-10006", { gpa: 3.85, currentSemester: 8 }, passAll),
    early: await student("early.one", "64-10007", { currentSemester: 2, advisingReason: E.AdvisingReason.TRANSFER }, []),
    normal: await makeUser("normal.one", E.Role.STUDENT, {
      studentProfile: { ...profile("64-10008"), studentType: E.StudentType.NORMAL, advisingReason: undefined },
    }),
  };
};

beforeEach(async () => {
  await Promise.all(Object.values(M).map((model) => model.deleteMany({})));
  f = await fixture();
});

const summary = async (user, student) => {
  const res = await request(app).get(`/api/students/${student._id}/advising-summary`).set(auth(user));
  expect(res.status).toBe(200);
  return res.body.data;
};

test("every role that may view a student gets the same summary", async () => {
  const [a, c, d] = await Promise.all([f.advisor, f.coordinator, f.admin].map((who) => summary(who, f.eligible)));
  expect(c).toEqual(a);
  expect(d).toEqual(a);
  expect(a).toMatchObject({
    student: { studentId: "64-10001", major: "CS", currentSemester: 7 },
    advisingReason: "FAILED_COURSES",
    term: { academicYear: "2026-2027", season: "WINTER" },
  });
});

test("the schedule status is the current term's, NOT_STARTED without one", async () => {
  expect((await summary(f.advisor, f.eligible)).schedule).toMatchObject({ workflowStatus: "NOT_STARTED", lastUpdatedAt: null });
  await M.Schedule.create({
    student: f.eligible._id,
    term: f.term._id,
    scheduleType: E.ScheduleType.ADVISING,
    workflowStatus: E.AdvisingWorkflowStatus.READY_FOR_STUDENT_REVIEW,
    createdBy: f.coordinator._id,
  });
  const { schedule } = await summary(f.coordinator, f.eligible);
  expect(schedule.workflowStatus).toBe("READY_FOR_STUDENT_REVIEW");
  expect(schedule.lastUpdatedAt).toEqual(expect.any(String));
  expect(schedule.blockingStep).toMatchObject({ by: "STUDENT" });
});

test("the credit-hour allowance follows the semester and probation", async () => {
  const hours = async (student) => (await summary(f.advisor, student)).creditHours;
  expect(await hours(f.eligible)).toMatchObject({ standard: 28, allowed: 28, isReduced: false, canReceiveExtraHours: true });
  expect(await hours(f.probation)).toMatchObject({
    semester: 5,
    standard: 30,
    allowed: 23,
    isReduced: true,
    probation: { reason: "STANDING" },
    canReceiveExtraHours: false,
  });
  expect(await hours(f.gpaProbation)).toMatchObject({
    standard: 24,
    allowed: 18,
    probation: { reason: "GPA", gpa: 3.85, threshold: 3.7 },
  });
  expect(await hours(f.early)).toMatchObject({ standard: null, allowed: null });
});

test("a student who completed everything is eligible for the bachelor project", async () => {
  const { bachelorProject } = await summary(f.advisor, f.eligible);
  expect(bachelorProject).toMatchObject({ isEligible: true, reasons: [], completedCount: 8, totalCount: 8 });
  expect(bachelorProject.english.map((c) => c.code)).toEqual(["AS 102", "CPS 402", "RPW 401", "SM 101"]);
});

test("only courses of the student's major and semesters 1-6 count: no electives, later semesters or deleted courses", async () => {
  const { bachelorProject } = await summary(f.advisor, f.early);
  expect(bachelorProject.totalCount).toBe(8);
  expect(bachelorProject.notCompletedCourses.map((c) => c.code)).toEqual(["CSEN 101", "CSEN 202", "CSEN 301", "MATH 601"]);
});

test("one failed course stays eligible, three do not", async () => {
  const one = (await summary(f.advisor, f.oneFailed)).bachelorProject;
  expect(one).toMatchObject({ isEligible: true, failedCourses: [{ code: "CSEN 101" }] });
  const three = (await summary(f.advisor, f.threeFailed)).bachelorProject;
  expect(three).toMatchObject({ isEligible: false, reasons: ["3 failed courses from semesters 1-6; at most 2 are allowed."] });
});

test("an English course that isn't complete blocks it, RPW included", async () => {
  const { bachelorProject } = await summary(f.advisor, f.noRpw);
  expect(bachelorProject.isEligible).toBe(false);
  expect(bachelorProject.reasons).toEqual(["English not complete: RPW 401."]);
});

test("access rules and errors", async () => {
  const get = (user, id) => request(app).get(`/api/students/${id}/advising-summary`).set(auth(user));
  expect((await get(f.eligible, f.oneFailed._id)).status).toBe(403);
  expect((await get(f.removedAdvisor, f.eligible._id)).status).toBe(403);
  expect((await get(f.advisor, f.normal._id)).body.error.code).toBe("STUDENT_NOT_FOUND");
  expect((await get(f.advisor, "not-an-id")).body.error.code).toBe("INVALID_STUDENT_ID");
  expect((await get(f.coordinator, f.advisor._id)).status).toBe(404);
  expect((await request(app).get(`/api/students/${f.eligible._id}/advising-summary`)).status).toBe(401);
});
