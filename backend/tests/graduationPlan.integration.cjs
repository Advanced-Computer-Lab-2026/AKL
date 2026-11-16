require("./setupEnv");
const { describe, it, before: beforeAll, after: afterAll, beforeEach } = require("node:test");
const { expect } = require("expect");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const request = require("supertest");
const { MongoMemoryServer } = require("mongodb-memory-server");

const M = require("../src/models");
const app = require("../src/app");
const {
  createPlan,
  decidePlan,
  deletePlan,
  getStudentPlan,
  listCandidates,
  getSubmissionView,
  listSubmittedPlans,
  submitPlan,
  updatePlan,
} = require("../src/services/graduationPlan.service");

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

/** The student's advising schedule for the term in progress. */
const makeSchedule = (student, workflowStatus = "PROCESSED", courses = []) =>
  M.Schedule.create({
    student: student._id,
    term: f.term._id,
    scheduleType: "ADVISING",
    workflowStatus,
    entries: courses.map((course) => ({ offering: new mongoose.Types.ObjectId(), course: course._id })),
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

  // The term in progress is Winter 2025-2026 (shown, fixed), so the plan covers
  // Spring and Summer 2025-2026 and Winter 2026-2027.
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
  // Failed before, so it is remaining and mandatory.
  await enroll(f.senior, f.winterOnly, "FAILED");
  // This term's schedule is processed, so the senior can get a plan.
  await makeSchedule(f.senior);
});

const WI = { season: "WINTER", academicYear: "2025-2026" };
const SP = { season: "SPRING", academicYear: "2025-2026" };
const SU = { season: "SUMMER", academicYear: "2025-2026" };
const WI2 = { season: "WINTER", academicYear: "2026-2027" };
const at = (course, term) => ({ courseId: String(course._id), ...term });
const setPrereqs = (course, ...prereqs) => M.Course.updateOne({ _id: course._id }, { prerequisites: prereqs.map((p) => p._id) });
const plan = (assignments) => createPlan(f.advisor, String(f.senior._id), assignments);
const courseIn = (view, course) => view.courses.find((c) => c.courseId === String(course._id));

describe("listCandidates", () => {
  it("lists only the advisor's advising students from semester 9 up", async () => {
    const { data, meta } = await listCandidates(f.advisor, {});
    expect(data.map((row) => row.fullName)).toEqual(["Senior Sam"]);
    expect(meta).toMatchObject({ total: 1, totalPages: 1 });
    expect(data[0]).toEqual({
      id: String(f.senior._id),
      fullName: "Senior Sam",
      email: "sam@student.guc.edu.eg",
      studentId: "55-90001",
      major: "CS",
      currentSemester: 9,
      scheduleProcessed: true,
      scheduleReopened: false,
      plan: null,
    });
  });

  it("puts students whose schedule isn't finalized last, and says when it was reopened", async () => {
    const make = (fullName, email, studentId) =>
      makeUser({
        fullName,
        email,
        role: "STUDENT",
        studentProfile: {
          ...studentProfile(studentId, 10),
          advisorHistory: [{ advisor: f.advisor._id, assignedAt: new Date(), assignedBy: f.coordinator._id }],
        },
      });
    await make("Aaron None", "aaron@student.guc.edu.eg", "55-90010");
    const bella = await make("Bella Reopened", "bella@student.guc.edu.eg", "55-90011");
    const reopened = await makeSchedule(bella, "DRAFT");
    await M.ActivityLog.create({
      actor: f.advisor._id,
      actorSnapshot: { fullName: "Adv One", email: "adv1@guc.edu.eg", role: "ADVISOR" },
      action: "SCHEDULE_REOPEN",
      entityType: "schedules",
      entityId: reopened._id,
      student: bella._id,
    });
    const { data, meta } = await listCandidates(f.advisor, {});
    expect(data.map((r) => [r.fullName, r.scheduleProcessed, r.scheduleReopened])).toEqual([
      ["Senior Sam", true, false],
      ["Aaron None", false, false],
      ["Bella Reopened", false, true],
    ]);
    expect(meta.total).toBe(3);
    expect((await listCandidates(f.advisor, { page: 2, limit: 2 })).data.map((r) => r.fullName)).toEqual([
      "Bella Reopened",
    ]);
  });

  it("searches by name, student ID or email", async () => {
    expect((await listCandidates(f.advisor, { q: "sam" })).data).toHaveLength(1);
    expect((await listCandidates(f.advisor, { q: "55-90001" })).data).toHaveLength(1);
    expect((await listCandidates(f.advisor, { q: "nobody" })).data).toHaveLength(0);
  });

  it("shows nothing to another advisor", async () => {
    expect((await listCandidates(f.otherAdvisor, {})).data).toEqual([]);
  });
});

describe("getStudentPlan", () => {
  it("shows the term in progress and plans the three after it, with each term's allowance", async () => {
    const view = await getStudentPlan(f.advisor, String(f.senior._id));
    expect(view.plan).toBeNull();
    expect(view.maxTermHours).toBe(34);
    expect(view.scheduleProcessed).toBe(true);
    expect(view.terms).toMatchObject([
      { ...WI, isCurrent: true, semester: 9, allowedHours: 24 },
      { ...SP, isCurrent: false, semester: 10, allowedHours: 24 },
      { ...SU, isCurrent: false, semester: 10, allowedHours: 24 },
      { ...WI2, isCurrent: false, semester: 11, allowedHours: 24 },
    ]);
  });

  it("fixes the term in progress to the processed schedule's courses", async () => {
    await M.Schedule.deleteMany({});
    await makeSchedule(f.senior, "PROCESSED", [f.springB]);
    const view = await getStudentPlan(f.advisor, String(f.senior._id));
    expect(view.terms[0].registered).toEqual([
      { courseId: String(f.springB._id), courseCode: "CSEN 902", name: "CSEN 902", creditHours: 8 },
    ]);
    // Being taken now: no longer remaining, and it counts as taken for its dependants.
    expect(courseIn(view, f.springB)).toBeUndefined();
    await setPrereqs(f.springA, f.springB);
    await expect(plan([at(f.springA, SP)])).resolves.toBeTruthy();
  });

  it("offers each course in its season's term and in Summer, and marks a failed course as mandatory", async () => {
    const view = await getStudentPlan(f.advisor, String(f.senior._id));
    expect(courseIn(view, f.springA).offeredIn).toEqual(["SPRING 2025-2026", "SUMMER 2025-2026"]);
    expect(courseIn(view, f.winterOnly)).toMatchObject({
      offeredIn: ["SUMMER 2025-2026", "WINTER 2026-2027"],
      history: "FAILED",
      isMandatory: true,
    });
  });

  it("also offers a course in a term where it has a published offering", async () => {
    const now = Date.now();
    const winter = await M.AcademicTerm.create({
      ...WI2,
      termStart: new Date(now + 300 * 86400000),
      termEnd: new Date(now + 400 * 86400000),
      teachingStart: new Date(now + 300 * 86400000),
      teachingEnd: new Date(now + 390 * 86400000),
      advisingDeadline: new Date(now + 310 * 86400000),
      swapDeadline: new Date(now + 310 * 86400000),
      createdBy: f.coordinator._id,
    });
    await M.CourseOffering.create({
      course: f.springA._id,
      term: winter._id,
      publicationStatus: "PUBLISHED",
      createdBy: f.coordinator._id,
    });
    const view = await getStudentPlan(f.advisor, String(f.senior._id));
    expect(courseIn(view, f.springA).offeredIn).toEqual(["SPRING 2025-2026", "SUMMER 2025-2026", "WINTER 2026-2027"]);
  });

  it("keeps a draft private from other advisors and from the coordinator", async () => {
    await plan([at(f.springA, SP)]);
    await expect(getStudentPlan(f.otherAdvisor, String(f.senior._id))).rejects.toMatchObject({
      code: "STUDENT_NOT_ASSIGNED",
    });
    expect((await getStudentPlan(f.coordinator, String(f.senior._id))).plan).toBeNull();
    await M.GraduationPlan.updateMany({}, { status: "SUBMITTED" });
    expect((await getStudentPlan(f.coordinator, String(f.senior._id))).plan).toMatchObject({ status: "SUBMITTED" });
  });

  it("marks the plan on the candidates list for its creator", async () => {
    await plan([]);
    expect((await listCandidates(f.advisor, {})).data[0].plan).toMatchObject({ status: "DRAFT" });
  });
});

describe("createPlan", () => {
  it("creates a private draft with courses across the terms", async () => {
    const assignments = [at(f.winterOnly, WI2), at(f.springA, SP)];
    const { plan: created } = await plan(assignments);
    expect(created).toMatchObject({ status: "DRAFT", assignments });
    const { plan: seen } = await getStudentPlan(f.advisor, String(f.senior._id));
    expect(seen.assignments).toEqual(assignments);
  });

  it("allows an empty or unfinished draft", async () => {
    expect((await plan([])).plan.assignments).toEqual([]);
  });

  it("refuses a term that does not offer the course", async () => {
    await expect(plan([at(f.springA, WI2)])).rejects.toMatchObject({ code: "COURSE_NOT_OFFERED", statusCode: 400 });
    // Summer takes any remaining course.
    await expect(plan([at(f.springA, SU)])).resolves.toBeTruthy();
    await M.GraduationPlan.deleteMany({});
    expect(await M.GraduationPlan.countDocuments()).toBe(0);
  });

  it("refuses a term outside the plan, a course assigned twice and a course that is not remaining", async () => {
    await expect(plan([at(f.springA, { season: "SPRING", academicYear: "2026-2027" })])).rejects.toMatchObject({
      code: "TERM_NOT_IN_PLAN",
    });
    await expect(plan([at(f.springA, SP), at(f.springA, SP)])).rejects.toMatchObject({ code: "COURSE_ASSIGNED_TWICE" });
    await expect(plan([at(f.passed, SP)])).rejects.toMatchObject({ code: "COURSE_NOT_REMAINING" });
  });

  it("refuses a course in the term in progress", async () => {
    await expect(plan([at(f.winterOnly, WI)])).rejects.toMatchObject({ code: "CURRENT_TERM_FIXED" });
  });

  it("refuses until this term's schedule is processed, including after a reopen", async () => {
    for (const status of [null, "DRAFT", "REOPENED"]) {
      await M.Schedule.deleteMany({});
      if (status) await makeSchedule(f.senior, status);
      expect((await getStudentPlan(f.advisor, String(f.senior._id))).scheduleProcessed).toBe(false);
      await expect(plan([])).rejects.toMatchObject({ code: "SCHEDULE_NOT_PROCESSED", statusCode: 409 });
    }
    expect((await listCandidates(f.advisor, {})).data[0].scheduleProcessed).toBe(false);
  });

  it("saves a term over the standard allowance, but refuses one above 34 hours", async () => {
    // 4 Spring courses x 8 h = 32 h: over the 24 h allowance, under 34.
    const extra = await Promise.all([makeCourse("CSEN 904", 9, ["SPRING"]), makeCourse("CSEN 905", 9, ["SPRING"])]);
    const spring = [f.springA, f.springB, ...extra];
    await expect(plan(spring.map((c) => at(c, SP)))).resolves.toBeTruthy();
    await M.GraduationPlan.deleteMany({});

    // A fifth makes 40 h.
    const fifth = await makeCourse("CSEN 906", 9, ["SPRING"]);
    await expect(plan([...spring, fifth].map((c) => at(c, SP)))).rejects.toMatchObject({
      code: "TERM_OVER_MAX_HOURS",
      statusCode: 400,
    });
  });

  it("rejects a student below semester 9, a second plan, another advisor and a removed advisor", async () => {
    await expect(createPlan(f.advisor, String(f.junior._id))).rejects.toMatchObject({ code: "NOT_ELIGIBLE_FOR_PLAN" });
    await plan([]);
    await expect(plan([])).rejects.toMatchObject({ code: "PLAN_ALREADY_EXISTS", statusCode: 409 });
    await expect(createPlan(f.otherAdvisor, String(f.senior._id))).rejects.toMatchObject({
      code: "STUDENT_NOT_ASSIGNED",
      statusCode: 403,
    });
    await expect(createPlan(f.removedAdvisor, String(f.senior._id))).rejects.toMatchObject({
      code: "ADVISOR_NOT_ACTIVE",
      statusCode: 403,
    });
  });
});

describe("prerequisites", () => {
  it("does not block a course whose prerequisite was failed", async () => {
    await setPrereqs(f.springA, f.winterOnly);
    await expect(plan([at(f.springA, SP)])).resolves.toBeTruthy();
  });

  it("locks a course whose prerequisite was never taken, until it is planned in an earlier term", async () => {
    const first = await makeCourse("CSEN 907", 9, ["WINTER", "SPRING"]);
    await setPrereqs(f.winterOnly, first);
    await expect(plan([at(f.winterOnly, WI2)])).rejects.toMatchObject({ code: "PREREQUISITES_NOT_MET" });
    await expect(plan([at(first, WI2), at(f.winterOnly, WI2)])).rejects.toMatchObject({ code: "PREREQUISITES_NOT_MET" });
    await expect(plan([at(first, SP), at(f.winterOnly, WI2)])).resolves.toBeTruthy();
  });

  it("locks a course whose prerequisite was dropped for attendance", async () => {
    const first = await makeCourse("CSEN 908", 9, ["WINTER"]);
    await enroll(f.senior, first, "UNATTENDED");
    await setPrereqs(f.springA, first);
    const view = await getStudentPlan(f.advisor, String(f.senior._id));
    expect(courseIn(view, f.springA).prerequisites).toEqual([
      { courseId: String(first._id), courseCode: "CSEN 908", state: "UNATTENDED" },
    ]);
    await expect(plan([at(f.springA, SP)])).rejects.toMatchObject({ code: "PREREQUISITES_NOT_MET" });
  });
});

describe("HTTP", () => {
  const path = (student) => `/api/graduation-plans/students/${student._id}`;

  it("creates a draft with 201 for an active advisor", async () => {
    const res = await request(app)
      .post(path(f.senior))
      .set(tokenFor(f.advisor))
      .send({ assignments: [at(f.springA, SP)] });
    expect(res.status).toBe(201);
    expect(res.body.data.plan).toMatchObject({ status: "DRAFT", assignments: [at(f.springA, SP)] });
  });

  it("returns 400 for a malformed course id or season", async () => {
    for (const assignment of [{ ...SP, courseId: "nope" }, at(f.springA, { season: "AUTUMN", academicYear: "2025-2026" })]) {
      const res = await request(app).post(path(f.senior)).set(tokenFor(f.advisor)).send({ assignments: [assignment] });
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe("VALIDATION_ERROR");
    }
  });

  it("keeps creation advisor-only", async () => {
    expect((await request(app).post(path(f.senior)).set(tokenFor(f.coordinator)).send({})).status).toBe(403);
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
    expect(res.body.data.terms.map((t) => t.season)).toEqual(["WINTER", "SPRING", "SUMMER", "WINTER"]);
  });
});

describe("updatePlan", () => {
  it("replaces the assignments of the advisor's own draft", async () => {
    await plan([at(f.springA, SP)]);
    const next = [at(f.springA, SP), at(f.winterOnly, WI2)];
    expect((await updatePlan(f.advisor, String(f.senior._id), next)).plan.assignments).toEqual(next);
    expect((await updatePlan(f.advisor, String(f.senior._id), [])).plan.assignments).toEqual([]);
  });

  it("returns 404 without a plan, refuses another advisor and a submitted plan", async () => {
    await expect(updatePlan(f.advisor, String(f.senior._id), [])).rejects.toMatchObject({ code: "PLAN_NOT_FOUND" });
    await plan([]);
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
    await plan([]);
    const res = await request(app)
      .put(`/api/graduation-plans/students/${f.senior._id}`)
      .set(tokenFor(f.advisor))
      .send({ assignments: [at(f.springA, SP)] });
    expect(res.status).toBe(200);
    expect(res.body.data.plan.assignments).toEqual([at(f.springA, SP)]);
  });
});

describe("deletePlan", () => {
  it("deletes the advisor's own draft, so a new one can be created", async () => {
    await plan([at(f.springA, SP)]);
    await deletePlan(f.advisor, String(f.senior._id));
    expect(await M.GraduationPlan.countDocuments({})).toBe(0);
    await expect(plan([])).resolves.toBeTruthy();
  });

  it("refuses a submitted plan, a missing plan and another advisor", async () => {
    await expect(deletePlan(f.advisor, String(f.senior._id))).rejects.toMatchObject({ code: "PLAN_NOT_FOUND" });
    await plan([]);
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
    await plan([]);
    const res = await request(app).delete(`/api/graduation-plans/students/${f.senior._id}`).set(tokenFor(f.advisor));
    expect(res.status).toBe(200);
  });
});

describe("submit and decide", () => {
  const all = () => [at(f.springA, SP), at(f.springB, SP), at(f.winterOnly, WI2)];
  const submit = (assignments) => submitPlan(f.advisor, String(f.senior._id), assignments);

  it("refuses to submit an unfinished plan or without a draft", async () => {
    await expect(submit(all())).rejects.toMatchObject({ code: "PLAN_NOT_FOUND" });
    await plan([]);
    await expect(submit([at(f.springA, SP)])).rejects.toMatchObject({
      code: "PLAN_INCOMPLETE",
      statusCode: 400,
      details: { unassigned: 2 },
    });
  });

  it("submits a complete plan, which is then read-only and visible to the coordinator", async () => {
    await plan([]);
    const { plan: submitted } = await submit(all());
    expect(submitted).toMatchObject({ status: "SUBMITTED", decision: null });
    expect(submitted.submittedAt).toBeTruthy();
    await expect(updatePlan(f.advisor, String(f.senior._id), [])).rejects.toMatchObject({ code: "PLAN_NOT_EDITABLE" });
    await expect(deletePlan(f.advisor, String(f.senior._id))).rejects.toMatchObject({ code: "PLAN_NOT_DELETABLE" });
    await expect(submit(all())).rejects.toMatchObject({ code: "PLAN_NOT_EDITABLE" });
    expect((await getStudentPlan(f.coordinator, String(f.senior._id))).plan).toMatchObject({ status: "SUBMITTED" });
  });

  it("refuses to submit once the schedule was reopened", async () => {
    await plan([]);
    await M.Schedule.updateMany({}, { workflowStatus: "REOPENED" });
    await expect(submit(all())).rejects.toMatchObject({ code: "SCHEDULE_NOT_PROCESSED" });
  });

  it("keeps an accepted plan read-only", async () => {
    await plan([]);
    const { plan: submitted } = await submit(all());
    const { plan: accepted } = await decidePlan(f.coordinator, submitted.id, { outcome: "ACCEPTED" });
    expect(accepted).toMatchObject({ status: "ACCEPTED", decision: { outcome: "ACCEPTED" } });
    await expect(updatePlan(f.advisor, String(f.senior._id), [])).rejects.toMatchObject({ code: "PLAN_NOT_EDITABLE" });
    await expect(decidePlan(f.coordinator, submitted.id, { outcome: "REJECTED", note: "x" })).rejects.toMatchObject({
      code: "PLAN_NOT_SUBMITTED",
    });
  });

  it("returns a rejected plan to its advisor as an editable draft with the note, ready to resubmit", async () => {
    await plan([]);
    const { plan: submitted } = await submit(all());
    await expect(decidePlan(f.coordinator, submitted.id, { outcome: "REJECTED" })).rejects.toMatchObject({
      code: "NOTE_REQUIRED",
    });
    const { plan: rejected } = await decidePlan(f.coordinator, submitted.id, {
      outcome: "REJECTED",
      note: "Move CSEN 902 to Summer.",
    });
    expect(rejected).toMatchObject({ status: "DRAFT", decision: { outcome: "REJECTED", note: "Move CSEN 902 to Summer." } });
    // Private again: the coordinator no longer sees it.
    expect((await getStudentPlan(f.coordinator, String(f.senior._id))).plan).toBeNull();
    expect((await listCandidates(f.advisor, {})).data[0].plan).toMatchObject({ status: "DRAFT", decision: "REJECTED" });
    await expect(updatePlan(f.advisor, String(f.senior._id), all())).resolves.toBeTruthy();
    expect((await submit(all())).plan.status).toBe("SUBMITTED");
  });

  it("submits over HTTP", async () => {
    await plan([]);
    const res = await request(app)
      .post(`/api/graduation-plans/students/${f.senior._id}/submit`)
      .set(tokenFor(f.advisor))
      .send({ assignments: all() });
    expect(res.status).toBe(200);
    expect(res.body.data.plan.status).toBe("SUBMITTED");
  });
});

describe("schedule lock from the plan", () => {
  const lock = require("../src/services/graduationPlanLock.service");
  const entries = (...courses) => courses.map((c) => ({ course: c._id }));
  const all = () => [at(f.springA, SP), at(f.springB, SP), at(f.winterOnly, WI2)];

  it("allows any course change while there is no plan or only a draft", async () => {
    await expect(lock.assertCoursesUnchanged(f.senior._id, entries(f.springA), entries(f.springB))).resolves.toBeUndefined();
    await plan([]);
    await expect(lock.assertCoursesUnchanged(f.senior._id, entries(f.springA), [])).resolves.toBeUndefined();
  });

  it("allows only slot changes once the plan is submitted or accepted", async () => {
    await plan([]);
    const { plan: submitted } = await submitPlan(f.advisor, String(f.senior._id), all());
    const before = entries(f.springA, f.springB);
    // Same courses (slots may differ): fine.
    await expect(lock.assertCoursesUnchanged(f.senior._id, before, entries(f.springB, f.springA))).resolves.toBeUndefined();
    for (const after of [entries(f.springA), entries(f.springA, f.springB, f.winterOnly), entries(f.springA, f.winterOnly)]) {
      await expect(lock.assertCoursesUnchanged(f.senior._id, before, after)).rejects.toMatchObject({
        code: "COURSES_LOCKED_BY_PLAN",
        statusCode: 409,
      });
    }
    await decidePlan(f.coordinator, submitted.id, { outcome: "ACCEPTED" });
    await expect(lock.assertCoursesUnchanged(f.senior._id, before, entries(f.springA))).rejects.toMatchObject({
      code: "COURSES_LOCKED_BY_PLAN",
    });
    expect(await lock.findLockingPlan(f.senior._id)).toMatchObject({ status: "ACCEPTED" });
  });

  it("deletes a draft (including a rejected one) on reopen, but keeps a submitted plan", async () => {
    await plan([]);
    expect(await lock.dropDraftPlanOnReopen(f.senior._id)).toBe(1);
    expect(await M.GraduationPlan.countDocuments()).toBe(0);

    await plan([]);
    const { plan: submitted } = await submitPlan(f.advisor, String(f.senior._id), all());
    expect(await lock.dropDraftPlanOnReopen(f.senior._id)).toBe(0);
    await decidePlan(f.coordinator, submitted.id, { outcome: "REJECTED", note: "Fix it." });
    expect(await lock.dropDraftPlanOnReopen(f.senior._id)).toBe(1);
  });

  it("says the schedule was reopened when the plan can't be made", async () => {
    const schedule = await M.Schedule.findOne({ student: f.senior._id });
    schedule.workflowStatus = "DRAFT";
    await schedule.save();
    await M.ActivityLog.create({
      actor: f.advisor._id,
      actorSnapshot: { fullName: "Adv One", email: "adv1@guc.edu.eg", role: "ADVISOR" },
      action: "SCHEDULE_REOPEN",
      entityType: "schedules",
      entityId: schedule._id,
      student: f.senior._id,
      term: f.term._id,
    });
    const view = await getStudentPlan(f.advisor, String(f.senior._id));
    expect(view).toMatchObject({ scheduleProcessed: false, scheduleReopened: true });
    await expect(plan([])).rejects.toMatchObject({
      code: "SCHEDULE_NOT_PROCESSED",
      message: expect.stringContaining("reopened"),
    });
  });
});

describe("advisor reassignment", () => {
  const reassign = () =>
    M.User.updateOne(
      { _id: f.senior._id },
      {
        "studentProfile.advisorHistory": [
          { advisor: f.advisor._id, assignedAt: new Date(), assignedBy: f.coordinator._id, endedAt: new Date() },
          { advisor: f.otherAdvisor._id, assignedAt: new Date(), assignedBy: f.coordinator._id },
        ],
      },
    );
  const id = () => String(f.senior._id);

  it("gives the new advisor the previous advisor's draft to edit, delete or replace", async () => {
    await plan([at(f.springA, SP)]);
    await reassign();
    expect((await getStudentPlan(f.otherAdvisor, id())).plan).toMatchObject({ status: "DRAFT" });
    expect((await listCandidates(f.otherAdvisor, {})).data[0].plan).toMatchObject({ status: "DRAFT" });
    await expect(getStudentPlan(f.advisor, id())).rejects.toMatchObject({ code: "STUDENT_NOT_ASSIGNED" });
    const next = [at(f.springA, SP), at(f.winterOnly, WI2)];
    expect((await updatePlan(f.otherAdvisor, id(), next)).plan.assignments).toEqual(next);
    await deletePlan(f.otherAdvisor, id());
    await expect(createPlan(f.otherAdvisor, id(), [])).resolves.toBeTruthy();
  });

  it("keeps a submitted plan submitted and read-only for the new advisor", async () => {
    await plan([]);
    await M.GraduationPlan.updateOne({ student: f.senior._id }, { status: "SUBMITTED" });
    await reassign();
    expect((await getStudentPlan(f.otherAdvisor, id())).plan).toMatchObject({ status: "SUBMITTED" });
    await expect(updatePlan(f.otherAdvisor, id(), [])).rejects.toMatchObject({ code: "PLAN_NOT_EDITABLE" });
    await expect(deletePlan(f.otherAdvisor, id())).rejects.toMatchObject({ code: "PLAN_NOT_DELETABLE" });
  });
});

describe("coordinator: submitted plans and decisions", () => {
  const all = () => [at(f.springA, SP), at(f.springB, SP), at(f.winterOnly, WI2)];
  const submitSenior = async () => {
    await plan([]);
    return (await submitPlan(f.advisor, String(f.senior._id), all())).plan;
  };

  it("lists submitted and accepted plans with the submitting advisor, never drafts", async () => {
    await plan([]);
    expect((await listSubmittedPlans({})).data).toEqual([]);
    await M.GraduationPlan.deleteMany({});
    const submitted = await submitSenior();
    const { data, meta } = await listSubmittedPlans({});
    expect(meta.total).toBe(1);
    expect(data[0]).toMatchObject({
      planId: submitted.id,
      status: "SUBMITTED",
      courseCount: 3,
      student: { id: String(f.senior._id), studentId: "55-90001", fullName: "Senior Sam" },
      advisor: { id: String(f.advisor._id), fullName: "Adv One", email: "adv1@guc.edu.eg" },
    });
    // A rejected submission stays listed; submitting again adds a new one, listed first.
    await decidePlan(f.coordinator, data[0].id, { outcome: "REJECTED", note: "Too heavy." });
    expect((await listSubmittedPlans({})).data.map((r) => r.status)).toEqual(["REJECTED"]);
    await submitPlan(f.advisor, String(f.senior._id), all());
    const both = await listSubmittedPlans({});
    expect(both.data.map((r) => r.status)).toEqual(["SUBMITTED", "REJECTED"]);
    expect((await listSubmittedPlans({ status: "REJECTED" })).data).toHaveLength(1);

    // The rejected submission keeps its own snapshot and note.
    const old = await getSubmissionView(both.data[1].id);
    expect(old.plan).toMatchObject({
      status: "DRAFT",
      decision: { outcome: "REJECTED", note: "Too heavy." },
      submittedBy: { fullName: "Adv One" },
    });
    expect(old.plan.assignments).toHaveLength(3);
    // Deciding it again is refused; the new submission can be decided.
    await expect(decidePlan(f.coordinator, both.data[1].id, { outcome: "ACCEPTED" })).rejects.toMatchObject({
      code: "PLAN_NOT_SUBMITTED",
    });
    await decidePlan(f.coordinator, both.data[0].id, { outcome: "ACCEPTED" });
    expect((await listSubmittedPlans({})).data.map((r) => r.status)).toEqual(["ACCEPTED", "REJECTED"]);
  });

  it("filters by status, advisor and submission date, and searches by student ID or advisor", async () => {
    const submitted = await submitSenior();
    const today = new Date().toISOString().slice(0, 10);
    expect((await listSubmittedPlans({ status: "ACCEPTED" })).data).toHaveLength(0);
    expect((await listSubmittedPlans({ status: "SUBMITTED" })).data).toHaveLength(1);
    expect((await listSubmittedPlans({ advisor: String(f.otherAdvisor._id) })).data).toHaveLength(0);
    expect((await listSubmittedPlans({ advisor: String(f.advisor._id) })).data).toHaveLength(1);
    expect((await listSubmittedPlans({ submittedFrom: today, submittedTo: today })).data).toHaveLength(1);
    expect((await listSubmittedPlans({ submittedTo: "2020-01-01" })).data).toHaveLength(0);
    for (const q of ["55-90001", "senior sam", "sam@student", "adv one", "ADV1@guc"]) {
      expect((await listSubmittedPlans({ q })).data).toHaveLength(1);
    }
    expect((await listSubmittedPlans({ q: "adv two" })).data).toHaveLength(0);
    await decidePlan(f.coordinator, submitted.id, { outcome: "ACCEPTED" });
    expect((await listSubmittedPlans({ status: "ACCEPTED" })).data[0]).toMatchObject({ status: "ACCEPTED" });
  });

  it("works over HTTP for the coordinator only, and decides with a note", async () => {
    const submitted = await submitSenior();
    expect((await request(app).get("/api/graduation-plans").set(tokenFor(f.advisor))).status).toBe(403);
    const list = await request(app).get("/api/graduation-plans?q=55-90001&status=SUBMITTED").set(tokenFor(f.coordinator));
    expect(list.status).toBe(200);
    expect(list.body.meta.total).toBe(1);

    const noNote = await request(app)
      .post(`/api/graduation-plans/submissions/${submitted.id}/decision`)
      .set(tokenFor(f.coordinator))
      .send({ outcome: "REJECTED", note: "  " });
    expect(noNote.status).toBe(400);

    const rejected = await request(app)
      .post(`/api/graduation-plans/submissions/${submitted.id}/decision`)
      .set(tokenFor(f.coordinator))
      .send({ outcome: "REJECTED", note: "Move one course to Summer." });
    expect(rejected.status).toBe(200);
    expect(rejected.body.data.plan).toMatchObject({
      status: "DRAFT",
      decision: { outcome: "REJECTED", note: "Move one course to Summer." },
    });

    // Submitted again: it awaits a new decision, then is accepted.
    await submitPlan(f.advisor, String(f.senior._id), all());
    const view = await getStudentPlan(f.coordinator, String(f.senior._id));
    expect(view.plan).toMatchObject({ status: "SUBMITTED", decision: null, submittedBy: { fullName: "Adv One" } });
    const accepted = await request(app)
      .post(`/api/graduation-plans/submissions/${submitted.id}/decision`)
      .set(tokenFor(f.coordinator))
      .send({ outcome: "ACCEPTED" });
    expect(accepted.status).toBe(200);
    expect(accepted.body.data.plan.status).toBe("ACCEPTED");
    expect(await M.Notification.countDocuments({ type: "GRADUATION_PLAN_DECIDED" })).toBe(2);
  });
});
