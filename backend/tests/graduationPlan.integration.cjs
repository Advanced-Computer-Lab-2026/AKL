require("./setupEnv");
const { describe, it, before: beforeAll, after: afterAll, beforeEach } = require("node:test");
const { expect } = require("expect");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const request = require("supertest");
const { MongoMemoryServer } = require("mongodb-memory-server");

const M = require("../src/models");
const app = require("../src/app");
const { createPlan, getStudentPlan, listCandidates, updatePlan, deletePlan } = require("../src/services/graduationPlan.service");

let mongod;
let f;

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  await Promise.all(Object.values(M).map((model) => model.init()));
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongod.stop();
});

const makeUser = (data) => M.User.create({ passwordHash: "x", isActive: true, ...data });

const makeCourse = (code, semester, seasons, hours = 8) =>
  M.Course.create({
    code,
    name: code,
    lectureHours: hours / 2,
    tutorialHours: hours / 2,
    labHours: 0,
    courseType: "CORE",
    majors: ["CS"],
    recommendedSemester: semester,
    offeringSeasons: seasons,
    isAvailable: true,
    createdBy: f.coordinator._id,
  });

const studentProfile = (studentId, currentSemester) => ({
  studentId,
  studentType: "ADVISING",
  faculty: "MET",
  major: "CS",
  currentSemester,
  academicStanding: "GOOD_ACADEMIC_STANDING",
  gpa: 2,
  studyGroup: "T1",
  advisingReason: "FAILED_COURSES",
});

const advisorProfile = (addedBy, status = "ACTIVE") => ({ advisingStatus: status, addedAt: new Date(), addedBy });

const enroll = (student, course, status) =>
  M.CourseEnrollment.create({
    student: student._id,
    course: course._id,
    term: f.term._id,
    status,
    creditHours: 8,
    results: [],
  });

const tokenFor = (user) => ({ Authorization: `Bearer ${jwt.sign({ sub: String(user._id) }, process.env.JWT_SECRET)}` });

beforeEach(async () => {
  await Promise.all(Object.values(M).map((model) => model.deleteMany({})));
  f = {};
  f.coordinator = await makeUser({ fullName: "Coord", email: "coord@guc.edu.eg", role: "COORDINATOR" });
  f.advisor = await makeUser({
    fullName: "Adv One",
    email: "adv1@guc.edu.eg",
    role: "ADVISOR",
    advisorProfile: advisorProfile(f.coordinator._id),
  });
  f.otherAdvisor = await makeUser({
    fullName: "Adv Two",
    email: "adv2@guc.edu.eg",
    role: "ADVISOR",
    advisorProfile: advisorProfile(f.coordinator._id),
  });
  f.removedAdvisor = await makeUser({
    fullName: "Adv Gone",
    email: "adv3@guc.edu.eg",
    role: "ADVISOR",
    advisorProfile: advisorProfile(f.coordinator._id, "REMOVED"),
  });

  // The term in progress is Winter, so the plan's term is the coming Spring.
  const now = Date.now();
  f.term = await M.AcademicTerm.create({
    academicYear: "2025-2026",
    season: "WINTER",
    termStart: new Date(now - 86400000),
    termEnd: new Date(now + 100 * 86400000),
    teachingStart: new Date(now),
    teachingEnd: new Date(now + 90 * 86400000),
    advisingDeadline: new Date(now + 30 * 86400000),
    swapDeadline: new Date(now + 30 * 86400000),
    createdBy: f.coordinator._id,
  });

  f.passed = await makeCourse("CSEN 101", 1, ["WINTER"]);
  f.springA = await makeCourse("CSEN 901", 9, ["SPRING"]);
  f.springB = await makeCourse("CSEN 902", 9, ["SPRING"]);
  f.winterOnly = await makeCourse("CSEN 903", 9, ["WINTER"]);

  f.senior = await makeUser({
    fullName: "Senior Sam",
    email: "sam@student.guc.edu.eg",
    role: "STUDENT",
    studentProfile: {
      ...studentProfile("55-90001", 9),
      advisorHistory: [{ advisor: f.advisor._id, assignedAt: new Date(), assignedBy: f.coordinator._id }],
    },
  });
  f.junior = await makeUser({
    fullName: "Junior Jo",
    email: "jo@student.guc.edu.eg",
    role: "STUDENT",
    studentProfile: {
      ...studentProfile("55-90002", 5),
      advisorHistory: [{ advisor: f.advisor._id, assignedAt: new Date(), assignedBy: f.coordinator._id }],
    },
  });
  await enroll(f.senior, f.passed, "PASSED");
  // Failed before and not offered in Spring: the exit-exam case, so a plan is still possible.
  await enroll(f.senior, f.winterOnly, "FAILED");
});

const ids = (...courses) => courses.map((c) => String(c._id));

describe("listCandidates", () => {
  it("lists only advising students from semester 9 up, with their readiness", async () => {
    const { data, meta } = await listCandidates(f.advisor, {});
    expect(data.map((row) => row.fullName)).toEqual(["Senior Sam"]);
    expect(meta).toMatchObject({ total: 1, totalPages: 1 });
    expect(data[0]).toMatchObject({
      studentId: "55-90001",
      currentSemester: 9,
      plan: null,
      readiness: {
        status: "EXIT_EXAM_POSSIBLE",
        targetTerm: { season: "SPRING", academicYear: "2025-2026" },
        allowedHours: 24,
        placeableHours: 16,
        blockedCount: 1,
      },
    });
  });

  it("searches by name, student ID or email", async () => {
    expect((await listCandidates(f.advisor, { q: "sam" })).data).toHaveLength(1);
    expect((await listCandidates(f.advisor, { q: "55-90001" })).data).toHaveLength(1);
    expect((await listCandidates(f.advisor, { q: "nobody" })).data).toHaveLength(0);
  });

  it("shows the exit-exam badge when the only blocked course was failed before", async () => {
    const { data } = await listCandidates(f.advisor, {});
    expect(data[0].readiness.status).toBe("EXIT_EXAM_POSSIBLE");
  });

  it("is READY once nothing is blocked and the hours fit", async () => {
    await M.CourseEnrollment.updateOne({ student: f.senior._id, course: f.winterOnly._id }, { status: "PASSED" });
    const { data } = await listCandidates(f.advisor, {});
    expect(data[0].readiness.status).toBe("READY");
  });
});

describe("createPlan", () => {
  it("creates a private draft for the next term and reports hours and unassigned courses", async () => {
    const { plan } = await createPlan(f.advisor, String(f.senior._id), ids(f.springA, f.springB));
    expect(plan).toMatchObject({
      status: "DRAFT",
      targetTerm: { season: "SPRING", academicYear: "2025-2026" },
      courseIds: ids(f.springA, f.springB),
    });
    expect(plan.check).toEqual({
      selectedHours: 16,
      allowedHours: 24,
      overBy: 0,
      unassignedCourseIds: ids(f.winterOnly),
    });
    expect(await M.GraduationPlan.countDocuments({ student: f.senior._id })).toBe(1);
  });

  it("allows an empty draft and ignores repeated course ids", async () => {
    const empty = await createPlan(f.advisor, String(f.senior._id));
    expect(empty.plan.courseIds).toEqual([]);
    await M.GraduationPlan.deleteMany({});
    const repeated = await createPlan(f.advisor, String(f.senior._id), [...ids(f.springA), ...ids(f.springA)]);
    expect(repeated.plan.courseIds).toEqual(ids(f.springA));
  });

  it("rejects a course that cannot be placed in the term, naming the reason", async () => {
    await expect(createPlan(f.advisor, String(f.senior._id), ids(f.winterOnly))).rejects.toMatchObject({
      code: "COURSE_CANNOT_BE_PLACED",
      statusCode: 400,
      details: { problems: [{ type: "NOT_OFFERED_IN_SEASON", season: "SPRING" }] },
    });
    expect(await M.GraduationPlan.countDocuments()).toBe(0);
  });

  it("rejects a course that is not one of the student's remaining courses", async () => {
    await expect(createPlan(f.advisor, String(f.senior._id), ids(f.passed))).rejects.toMatchObject({
      code: "COURSE_NOT_REMAINING",
    });
  });

  it("rejects a student below semester 9", async () => {
    await expect(createPlan(f.advisor, String(f.junior._id))).rejects.toMatchObject({
      code: "NOT_ELIGIBLE_FOR_PLAN",
      statusCode: 400,
    });
  });

  it("allows only one plan per student", async () => {
    await createPlan(f.advisor, String(f.senior._id));
    await expect(createPlan(f.advisor, String(f.senior._id))).rejects.toMatchObject({
      code: "PLAN_ALREADY_EXISTS",
      statusCode: 409,
    });
  });

  it("refuses an advisor the student is not assigned to", async () => {
    await expect(createPlan(f.otherAdvisor, String(f.senior._id))).rejects.toMatchObject({
      code: "STUDENT_NOT_ASSIGNED",
      statusCode: 403,
    });
  });

  it("refuses an advisor who was removed from the advising system", async () => {
    await expect(createPlan(f.removedAdvisor, String(f.senior._id))).rejects.toMatchObject({
      code: "ADVISOR_NOT_ACTIVE",
      statusCode: 403,
    });
  });

  it("reports a hours overrun in the draft instead of refusing it", async () => {
    // 4 courses x 8h = 32h against the 24h allowance.
    const extra = await Promise.all([makeCourse("CSEN 904", 9, ["SPRING"]), makeCourse("CSEN 905", 9, ["SPRING"])]);
    const { plan } = await createPlan(f.advisor, String(f.senior._id), ids(f.springA, f.springB, ...extra));
    expect(plan.check).toMatchObject({ selectedHours: 32, allowedHours: 24, overBy: 8 });
  });
});

describe("getStudentPlan visibility", () => {
  beforeEach(async () => {
    await createPlan(f.advisor, String(f.senior._id), ids(f.springA));
  });

  it("shows a draft to the advisor who created it", async () => {
    const { plan } = await getStudentPlan(f.advisor, String(f.senior._id));
    expect(plan).toMatchObject({ status: "DRAFT", courseIds: ids(f.springA) });
  });

  it("keeps a draft private from other advisors and from the coordinator", async () => {
    await expect(getStudentPlan(f.otherAdvisor, String(f.senior._id))).rejects.toMatchObject({
      code: "STUDENT_NOT_ASSIGNED",
    });
    expect((await getStudentPlan(f.coordinator, String(f.senior._id))).plan).toBeNull();
  });

  it("shows the coordinator a submitted plan", async () => {
    await M.GraduationPlan.updateMany({}, { status: "SUBMITTED" });
    expect((await getStudentPlan(f.coordinator, String(f.senior._id))).plan).toMatchObject({ status: "SUBMITTED" });
  });

  it("marks the plan on the candidates list for its creator only", async () => {
    expect((await listCandidates(f.advisor, {})).data[0].plan).toMatchObject({ status: "DRAFT" });
    expect((await listCandidates(f.otherAdvisor, {})).data).toEqual([]);
  });
});

describe("HTTP", () => {
  const path = (student) => `/api/graduation-plans/students/${student._id}`;

  it("creates a draft with 201 for an active advisor", async () => {
    const res = await request(app).post(path(f.senior)).set(tokenFor(f.advisor)).send({ courseIds: ids(f.springA) });
    expect(res.status).toBe(201);
    expect(res.body.data.plan).toMatchObject({ status: "DRAFT", courseIds: ids(f.springA) });
  });

  it("returns 400 for a malformed course id", async () => {
    const res = await request(app).post(path(f.senior)).set(tokenFor(f.advisor)).send({ courseIds: ["nope"] });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("keeps creation advisor-only", async () => {
    const res = await request(app).post(path(f.senior)).set(tokenFor(f.coordinator)).send({});
    expect(res.status).toBe(403);
    expect((await request(app).post(path(f.senior)).send({})).status).toBe(401);
  });

  it("lists candidates for an advisor but not for a student", async () => {
    const ok = await request(app).get("/api/graduation-plans/candidates").set(tokenFor(f.advisor));
    expect(ok.status).toBe(200);
    expect(ok.body.data).toHaveLength(1);
    expect((await request(app).get("/api/graduation-plans/candidates").set(tokenFor(f.senior))).status).toBe(403);
  });

  it("lets the coordinator read a student's plan view", async () => {
    const res = await request(app).get(path(f.senior)).set(tokenFor(f.coordinator));
    expect(res.status).toBe(200);
    expect(res.body.data.plan).toBeNull();
    expect(res.body.data.readiness.targetTerm.season).toBe("SPRING");
  });
});

describe("updatePlan", () => {
  it("replaces the courses of the advisor's own draft", async () => {
    await createPlan(f.advisor, String(f.senior._id), ids(f.springA));
    const { plan } = await updatePlan(f.advisor, String(f.senior._id), ids(f.springA, f.springB));
    expect(plan.courseIds).toEqual(ids(f.springA, f.springB));
    const cleared = await updatePlan(f.advisor, String(f.senior._id), []);
    expect(cleared.plan.courseIds).toEqual([]);
  });

  it("returns 404 when there is no plan, and rejects courses that cannot be placed", async () => {
    await expect(updatePlan(f.advisor, String(f.senior._id), [])).rejects.toMatchObject({ code: "PLAN_NOT_FOUND" });
    await createPlan(f.advisor, String(f.senior._id));
    await expect(updatePlan(f.advisor, String(f.senior._id), ["000000000000000000000000"])).rejects.toMatchObject({
      code: "COURSE_NOT_REMAINING",
    });
  });

  it("does not let another advisor edit it, and refuses a submitted plan", async () => {
    await createPlan(f.advisor, String(f.senior._id));
    await expect(updatePlan(f.otherAdvisor, String(f.senior._id), [])).rejects.toMatchObject({
      code: "STUDENT_NOT_ASSIGNED",
    });
    await M.GraduationPlan.updateOne({ student: f.senior._id }, { status: "SUBMITTED" });
    await expect(updatePlan(f.advisor, String(f.senior._id), [])).rejects.toMatchObject({
      code: "PLAN_NOT_EDITABLE",
      statusCode: 409,
    });
  });

  it("works over HTTP with PUT", async () => {
    await createPlan(f.advisor, String(f.senior._id));
    const res = await request(app)
      .put(`/api/graduation-plans/students/${f.senior._id}`)
      .set(tokenFor(f.advisor))
      .send({ courseIds: ids(f.springA) });
    expect(res.status).toBe(200);
    expect(res.body.data.plan.courseIds).toEqual(ids(f.springA));
  });
});

describe("deletePlan", () => {
  it("deletes the advisor's own draft, so a new one can be created", async () => {
    await createPlan(f.advisor, String(f.senior._id), ids(f.springA));
    await deletePlan(f.advisor, String(f.senior._id));
    expect(await M.GraduationPlan.countDocuments({})).toBe(0);
    await expect(createPlan(f.advisor, String(f.senior._id))).resolves.toBeTruthy();
  });

  it("refuses a submitted plan, a missing plan and another advisor", async () => {
    await expect(deletePlan(f.advisor, String(f.senior._id))).rejects.toMatchObject({ code: "PLAN_NOT_FOUND" });
    await createPlan(f.advisor, String(f.senior._id));
    await expect(deletePlan(f.otherAdvisor, String(f.senior._id))).rejects.toMatchObject({
      code: "STUDENT_NOT_ASSIGNED",
    });
    await M.GraduationPlan.updateOne({ student: f.senior._id }, { status: "SUBMITTED" });
    await expect(deletePlan(f.advisor, String(f.senior._id))).rejects.toMatchObject({
      code: "PLAN_NOT_DELETABLE",
      statusCode: 409,
    });
  });

  it("works over HTTP with DELETE", async () => {
    await createPlan(f.advisor, String(f.senior._id));
    const res = await request(app).delete(`/api/graduation-plans/students/${f.senior._id}`).set(tokenFor(f.advisor));
    expect(res.status).toBe(200);
  });
});

describe("prerequisites", () => {
  it("blocks a course until every prerequisite is passed, and refuses to place it", async () => {
    await M.Course.updateOne({ _id: f.springB._id }, { prerequisites: [f.springA._id] });
    const before = (await getStudentPlan(f.advisor, String(f.senior._id))).readiness.courses;
    expect(before.find((c) => c.courseCode === "CSEN 902")).toMatchObject({
      canPlace: false,
      problems: [{ type: "UNMET_PREREQUISITES", courseCodes: ["CSEN 901"] }],
    });
    // Not even together with its prerequisite in the same term.
    await expect(createPlan(f.advisor, String(f.senior._id), ids(f.springA, f.springB))).rejects.toMatchObject({
      code: "COURSE_CANNOT_BE_PLACED",
    });

    await enroll(f.senior, f.springA, "PASSED");
    const after = (await getStudentPlan(f.advisor, String(f.senior._id))).readiness.courses;
    expect(after.find((c) => c.courseCode === "CSEN 902")).toMatchObject({ canPlace: true });
  });

  it("does not count a prerequisite the student is still taking", async () => {
    await M.Course.updateOne({ _id: f.springB._id }, { prerequisites: [f.springA._id] });
    await enroll(f.senior, f.springA, "IN_PROGRESS");
    const courses = (await getStudentPlan(f.advisor, String(f.senior._id))).readiness.courses;
    expect(courses.find((c) => c.courseCode === "CSEN 902")).toMatchObject({ canPlace: false });
  });
});
