const jwt = require("jsonwebtoken");
const request = require("supertest");

jest.mock("../src/models", () => ({
  User: { findOne: jest.fn(), findById: jest.fn() },
  CourseEnrollment: { find: jest.fn() },
  AcademicTerm: { findOne: jest.fn() },
  MandatoryRemovalRequest: { find: jest.fn() },
  // The list also looks at this term's draft, for the removal reasons.
  Schedule: { findOne: jest.fn() },
}));

/** Chainable stand-in for a Mongoose query that resolves to `result`. */
const query = (result) => {
  const q = {
    select: () => q,
    sort: () => q,
    populate: () => q,
    lean: () => Promise.resolve(result),
    then: (resolve, reject) => Promise.resolve(result).then(resolve, reject),
  };
  return q;
};

const staffUser = (id, role) => ({ _id: id, fullName: "Staff", email: `${id}@guc.edu.eg`, role, isActive: true });
const advisor = staffUser("64b0000000000000000000a1", "ADVISOR");
const coordinator = staffUser("64b0000000000000000000c1", "COORDINATOR");
const admin = staffUser("64b0000000000000000000d1", "ADMINISTRATOR");

const student = (id, studentId, studentType) => ({
  _id: id,
  fullName: `Student ${studentId}`,
  email: `${studentId}@student.guc.edu.eg`,
  role: "STUDENT",
  isActive: true,
  studentProfile: { studentId, studentType, major: "CS", advisorHistory: [] },
});
const youssef = student("64b0000000000000000000b2", "55-4321", "ADVISING");
const laila = student("64b0000000000000000000b3", "55-1111", "ADVISING");
const sara = student("64b0000000000000000000b1", "58-12345", "NORMAL");

const W25 = { academicYear: "2025-2026", season: "WINTER", termStart: new Date("2025-09-01") };
const S26 = { academicYear: "2025-2026", season: "SPRING", termStart: new Date("2026-02-01") };
const W26 = { academicYear: "2026-2027", season: "WINTER", termStart: new Date("2026-09-01") };

const cs1 = { _id: "cs1", code: "CSEN 102", name: "Intro to CS", lectureHours: 2, tutorialHours: 2, offeringSeasons: ["WINTER"], prerequisites: [] };
const math2 = { _id: "m2", code: "MATH 203", name: "Mathematics II", lectureHours: 4, tutorialHours: 2, offeringSeasons: ["SPRING"], prerequisites: [{ _id: "m1", code: "MATH 103", name: "Mathematics I" }] };
const phys = { _id: "p1", code: "PHYS 101", name: "Physics I", lectureHours: 2, tutorialHours: 2, offeringSeasons: ["WINTER", "SUMMER"], prerequisites: [] };
const ds = { _id: "ds", code: "CSEN 301", name: "Data Structures", lectureHours: 4, tutorialHours: 2, offeringSeasons: ["WINTER"], prerequisites: [] };
const db = { _id: "db", code: "CSEN 501", name: "Databases", lectureHours: 2, tutorialHours: 2, offeringSeasons: ["WINTER"], prerequisites: [] };

const result = (sitting, grade, gradePoints, recordedAt) => ({
  sitting, grade, gradePoints, passed: false, recordedAt: new Date(recordedAt),
});

const ENROLLMENTS = [
  // MATH 203: failed twice (listed out of order), still mandatory.
  { student: youssef._id, course: math2, term: S26, status: "UNATTENDED", results: [] },
  { student: youssef._id, course: math2, term: W25, status: "FAILED", results: [
    result("REGULAR", "F", 5, "2026-01-10"),
    result("FIRST_MAKEUP", "Dm", 4.3, "2026-02-01"),
  ] },
  // PHYS 101: failed once, still mandatory.
  { student: youssef._id, course: phys, term: W25, status: "FAILED", results: [result("REGULAR", "F", 5, "2026-01-10")] },
  // CSEN 102: failed, then passed on a retake -> cleared.
  { student: youssef._id, course: cs1, term: W25, status: "FAILED", results: [] },
  { student: youssef._id, course: cs1, term: S26, status: "PASSED", results: [] },
  // CSEN 301: unattended, being retaken now -> cleared.
  { student: youssef._id, course: ds, term: S26, status: "UNATTENDED", results: [] },
  { student: youssef._id, course: ds, term: W26, status: "IN_PROGRESS", results: [] },
  // CSEN 501: simply passed -> never a candidate.
  { student: youssef._id, course: db, term: W25, status: "PASSED", results: [] },
  // Deleted course -> skipped.
  { student: youssef._id, course: null, term: W25, status: "FAILED", results: [] },
];

let app;
let models;
let removals;

beforeEach(() => {
  removals = [];
  jest.isolateModules(() => {
    models = require("../src/models");
    app = require("../src/app");
  });

  const users = [advisor, coordinator, admin, youssef, laila, sara];
  models.User.findById.mockImplementation((id) => query(users.find((u) => u._id === String(id)) ?? null));
  models.User.findOne.mockImplementation((filter) =>
    query(
      users.find(
        (u) =>
          u._id === String(filter._id) &&
          u.role === filter.role &&
          u.studentProfile?.studentType === filter["studentProfile.studentType"],
      ) ?? null,
    ),
  );
  models.CourseEnrollment.find.mockImplementation((filter) =>
    query(ENROLLMENTS.filter((e) => e.student === String(filter.student))),
  );
  models.AcademicTerm.findOne.mockImplementation(() => query({ _id: "t-current" }));
  models.MandatoryRemovalRequest.find.mockImplementation(() => query(removals));
  models.Schedule.findOne.mockImplementation(() => query(null));
});

const as = (who, path) =>
  request(app)
    .get(path)
    .set("Authorization", `Bearer ${jwt.sign({ sub: who._id, role: who.role }, process.env.JWT_SECRET)}`);

const path = (who) => `/api/students/${who._id}/mandatory-courses`;

describe("GET /api/students/:studentId/mandatory-courses: access", () => {
  test("rejects a request without a token with 401", async () => {
    expect((await request(app).get(path(youssef))).status).toBe(401);
  });

  test.each([
    ["advisor", advisor],
    ["coordinator", coordinator],
  ])("a %s can view any advising student's candidates", async (_label, who) => {
    const res = await as(who, path(youssef));
    expect(res.status).toBe(200);
  });

  test.each([
    ["an administrator", admin],
    ["an advising student (even for themselves)", youssef],
    ["a normal student", sara],
  ])("%s is not allowed", async (_label, who) => {
    const res = await as(who, path(youssef));

    expect(res.status).toBe(403);
    expect(models.CourseEnrollment.find).not.toHaveBeenCalled();
  });

  test("a normal student's id is a 404", async () => {
    const res = await as(advisor, path(sara));

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("STUDENT_NOT_FOUND");
  });

  test("a malformed id is a 400", async () => {
    const res = await as(advisor, "/api/students/not-an-id/mandatory-courses");

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("INVALID_STUDENT_ID");
  });
});

describe("GET /api/students/:studentId/mandatory-courses: content", () => {
  test("lists failed/unattended courses not since passed or in progress, one entry per course", async () => {
    const res = await as(advisor, path(youssef));

    expect(res.body).toEqual({
      success: true,
      data: {
        student: { id: youssef._id, fullName: "Student 55-4321", studentId: "55-4321", major: "CS" },
        advisorId: null,
        mandatoryCourses: [
          {
            courseId: "m2",
            courseCode: "MATH 203",
            name: "Mathematics II",
            creditHours: 6,
            offeringSeasons: ["SPRING"],
            prerequisites: [{ courseId: "m1", courseCode: "MATH 103", name: "Mathematics I" }],
            latestStatus: "UNATTENDED",
            attempts: [
              {
                term: { academicYear: "2025-2026", season: "WINTER" },
                status: "FAILED",
                result: { grade: "Dm", gradePoints: 4.3, sitting: "FIRST_MAKEUP" },
              },
              { term: { academicYear: "2025-2026", season: "SPRING" }, status: "UNATTENDED", result: null },
            ],
            removalRequest: null,
            reasonEligibility: {
              MAKEUP_ELIGIBILITY: { allowed: false, hint: "Only a failed course can be eligible for a makeup exam." },
              DEFERRAL_OVER_157_HOURS: { allowed: false, hint: "The student has completed 0 credit hours (must be more than 157)." },
              DEFERRAL_RESTRICTED_PAIR: { allowed: false, hint: "No other Math course is in the student's term, so there is no restricted pair." },
            },
          },
          {
            courseId: "p1",
            courseCode: "PHYS 101",
            name: "Physics I",
            creditHours: 4,
            offeringSeasons: ["WINTER", "SUMMER"],
            prerequisites: [],
            latestStatus: "FAILED",
            attempts: [
              {
                term: { academicYear: "2025-2026", season: "WINTER" },
                status: "FAILED",
                result: { grade: "F", gradePoints: 5, sitting: "REGULAR" },
              },
            ],
            removalRequest: null,
            reasonEligibility: {
              MAKEUP_ELIGIBILITY: { allowed: true, hint: "Eligible for a first makeup exam." },
              DEFERRAL_OVER_157_HOURS: { allowed: false, hint: "The student has completed 0 credit hours (must be more than 157)." },
              DEFERRAL_RESTRICTED_PAIR: { allowed: false, hint: "No other Physics course is in the student's term, so there is no restricted pair." },
            },
          },
        ],
        totalCreditHours: 10,
        completedCreditHours: 0,
      },
    });
  });

  test("an approved removal takes the course off the list; a pending one leaves it and is shown", async () => {
    removals = [
      { _id: "r1", course: "m2", reason: "DEFERRAL_OVER_157_HOURS", status: "APPROVED" },
      { _id: "r2", course: "p1", reason: "MAKEUP_ELIGIBILITY", status: "PENDING" },
    ];

    const res = await as(advisor, path(youssef));

    expect(res.body.data.mandatoryCourses.map((c) => c.courseCode)).toEqual(["PHYS 101"]);
    expect(res.body.data.mandatoryCourses[0].removalRequest).toEqual({
      id: "r2",
      reason: "MAKEUP_ELIGIBILITY",
      status: "PENDING",
    });
    expect(res.body.data.totalCreditHours).toBe(4);
  });

  test("a student with no failed or unattended courses has none", async () => {
    const res = await as(coordinator, path(laila));

    expect(res.status).toBe(200);
    expect(res.body.data.mandatoryCourses).toEqual([]);
    expect(res.body.data.totalCreditHours).toBe(0);
  });
});
