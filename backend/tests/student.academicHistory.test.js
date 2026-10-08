const jwt = require("jsonwebtoken");
const request = require("supertest");

jest.mock("../src/models", () => ({
  User: { findOne: jest.fn(), findById: jest.fn() },
  AcademicTerm: { findOne: jest.fn() },
  Schedule: { findOne: jest.fn() },
  Course: { find: jest.fn() },
  CourseEnrollment: { find: jest.fn() },
}));

/** Chainable stand-in for a Mongoose query that resolves to `result`. */
const query = (result) => {
  const q = {
    select: () => q,
    populate: () => q,
    sort: () => q,
    lean: () => Promise.resolve(result),
    then: (resolve, reject) => Promise.resolve(result).then(resolve, reject),
  };
  return q;
};

const nadaAdvisor = {
  _id: "64b0000000000000000000a1",
  fullName: "Nada Fawzy",
  email: "nada@guc.edu.eg",
  role: "ADVISOR",
  isActive: true,
};
const otherAdvisor = { ...nadaAdvisor, _id: "64b0000000000000000000a2", email: "omar@guc.edu.eg" };
const coordinator = { ...nadaAdvisor, _id: "64b0000000000000000000c1", role: "COORDINATOR" };
const admin = { ...nadaAdvisor, _id: "64b0000000000000000000d1", role: "ADMINISTRATOR" };

const youssef = {
  _id: "64b0000000000000000000b2",
  fullName: "Youssef Ali",
  email: "youssef@student.guc.edu.eg",
  role: "STUDENT",
  isActive: true,
  studentProfile: {
    studentId: "55-4321",
    studentType: "ADVISING",
    major: "CS",
    currentSemester: 3,
    gpa: 3.92,
    completedCreditHours: 14,
    academicStanding: "PROBATION",
    advisorHistory: [
      { advisor: { _id: otherAdvisor._id, fullName: "Old", email: "old@guc.edu.eg" }, endedAt: new Date("2025-01-01") },
      { advisor: { _id: nadaAdvisor._id, fullName: nadaAdvisor.fullName, email: nadaAdvisor.email } },
    ],
  },
};
const laila = {
  ...youssef,
  _id: "64b0000000000000000000b3",
  email: "laila@student.guc.edu.eg",
  studentProfile: { ...youssef.studentProfile, studentId: "55-1111" },
};
const sara = {
  ...youssef,
  _id: "64b0000000000000000000b1",
  studentProfile: { ...youssef.studentProfile, studentType: "NORMAL" },
};

const WINTER_25 = { _id: "t1", academicYear: "2025-2026", season: "WINTER", termStart: new Date("2025-09-01") };
const SPRING_26 = { _id: "t2", academicYear: "2025-2026", season: "SPRING", termStart: new Date("2026-02-01") };
const WINTER_26 = { _id: "t3", academicYear: "2026-2027", season: "WINTER", termStart: new Date("2026-09-01") };

const math1 = { _id: "m1", code: "MATH 103", name: "Mathematics I", creditHours: 6, courseType: "CORE", recommendedSemester: 1, offeringSeasons: ["WINTER"], prerequisites: [] };
const cs1 = { _id: "cs1", code: "CSEN 102", name: "Intro to CS", creditHours: 4, courseType: "CORE", recommendedSemester: 1, offeringSeasons: ["WINTER"], prerequisites: [] };
const math2 = { _id: "m2", code: "MATH 203", name: "Mathematics II", creditHours: 6, courseType: "CORE", recommendedSemester: 2, offeringSeasons: ["SPRING", "SUMMER"], prerequisites: [math1] };
const cs2 = { _id: "cs2", code: "CSEN 202", name: "Programming II", creditHours: 4, courseType: "CORE", recommendedSemester: 2, offeringSeasons: ["SPRING"], prerequisites: [cs1] };
const ds = { _id: "ds", code: "CSEN 301", name: "Data Structures", creditHours: 6, courseType: "CORE", recommendedSemester: 3, offeringSeasons: ["WINTER"], prerequisites: [cs2, null] };

const result = (sitting, grade, gradePoints, passed, recordedAt) => ({
  sitting, grade, gradePoints, passed, recordedAt: new Date(recordedAt),
});

const ENROLLMENTS = [
  // Listed out of order on purpose: the response is sorted by term, then code.
  { course: cs2, term: SPRING_26, status: "FAILED", creditHours: 4, results: [result("REGULAR", "F", 5, false, "2026-06-01")] },
  { course: math1, term: WINTER_25, status: "PASSED", creditHours: 6, results: [
    result("FIRST_MAKEUP", "C", 2.7, true, "2026-02-01"),
    result("REGULAR", "F", 5, false, "2026-01-10"),
  ] },
  { course: cs1, term: WINTER_25, status: "PASSED", creditHours: 4, results: [result("REGULAR", "A", 1.0, true, "2026-01-10")] },
  { course: math2, term: WINTER_26, status: "IN_PROGRESS", creditHours: 6, results: [] },
  { course: null, term: WINTER_26, status: "PASSED", creditHours: 2, results: [] }, // deleted course
];

let app;
let models;

beforeEach(() => {
  jest.isolateModules(() => {
    models = require("../src/models");
    app = require("../src/app");
  });

  const users = [nadaAdvisor, otherAdvisor, coordinator, admin, youssef, laila, sara];
  models.User.findById.mockImplementation((id) =>
    query(users.find((u) => u._id === String(id)) ?? null),
  );
  // Behaves like the database filter: an ADVISING student with this id.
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
    query(String(filter.student) === youssef._id ? ENROLLMENTS : []),
  );
  models.Course.find.mockImplementation(() => query([ds, math2, cs2, cs1, math1]));
});

const as = (who, path) =>
  request(app)
    .get(path)
    .set("Authorization", `Bearer ${jwt.sign({ sub: who._id, role: who.role }, process.env.JWT_SECRET)}`);

const summary = (course) => ({ courseId: course._id, courseCode: course.code, name: course.name });
const term = ({ academicYear, season }) => ({ academicYear, season });

describe("academic history: access", () => {
  test("rejects a request without a token with 401", async () => {
    const res = await request(app).get("/api/students/me/academic-history");
    expect(res.status).toBe(401);
  });

  test("an advising student can view their own history", async () => {
    const res = await as(youssef, "/api/students/me/academic-history");

    expect(res.status).toBe(200);
    expect(res.body.data.student.id).toBe(youssef._id);
  });

  test("a normal student gets 403 on /me", async () => {
    const res = await as(sara, "/api/students/me/academic-history");

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe("FORBIDDEN");
    expect(models.CourseEnrollment.find).not.toHaveBeenCalled();
  });

  test("a student cannot open another student's history by id", async () => {
    const res = await as(youssef, `/api/students/${laila._id}/academic-history`);

    expect(res.status).toBe(403);
    expect(models.User.findOne).not.toHaveBeenCalled();
  });

  test.each([
    ["their own advisee", nadaAdvisor],
    ["any advising student (not their advisee)", otherAdvisor],
  ])("an advisor can view %s", async (_label, who) => {
    const res = await as(who, `/api/students/${youssef._id}/academic-history`);

    expect(res.status).toBe(200);
    expect(res.body.data.student.studentId).toBe("55-4321");
  });

  test("a coordinator can view any advising student", async () => {
    const res = await as(coordinator, `/api/students/${laila._id}/academic-history`);

    expect(res.status).toBe(200);
    expect(res.body.data.student.id).toBe(laila._id);
  });

  test("an administrator is not allowed", async () => {
    const res = await as(admin, `/api/students/${youssef._id}/academic-history`);
    expect(res.status).toBe(403);
  });

  test("a normal student's history is a 404 for staff", async () => {
    const res = await as(coordinator, `/api/students/${sara._id}/academic-history`);

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("STUDENT_NOT_FOUND");
  });

  test("a malformed id is a 400", async () => {
    const res = await as(coordinator, "/api/students/not-an-id/academic-history");

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("INVALID_STUDENT_ID");
  });
});

describe("academic history: content", () => {
  test("returns the student summary, completed, current and remaining courses", async () => {
    const res = await as(youssef, "/api/students/me/academic-history");

    expect(res.body).toEqual({
      success: true,
      data: {
        student: {
          id: youssef._id,
          fullName: "Youssef Ali",
          email: youssef.email,
          studentId: "55-4321",
          major: "CS",
          currentSemester: 3,
          gpa: 3.92,
          completedCreditHours: 14,
          advisor: { id: nadaAdvisor._id, fullName: "Nada Fawzy", email: "nada@guc.edu.eg" },
        },
        completedCourses: [
          {
            ...summary(cs1), creditHours: 4, term: term(WINTER_25), status: "PASSED",
            result: { grade: "A", gradePoints: 1.0, sitting: "REGULAR" },
          },
          {
            // The makeup is the final result, not the failed regular sitting.
            ...summary(math1), creditHours: 6, term: term(WINTER_25), status: "PASSED",
            result: { grade: "C", gradePoints: 2.7, sitting: "FIRST_MAKEUP" },
          },
          {
            ...summary(cs2), creditHours: 4, term: term(SPRING_26), status: "FAILED",
            result: { grade: "F", gradePoints: 5, sitting: "REGULAR" },
          },
        ],
        currentCourses: [{ ...summary(math2), creditHours: 6, term: term(WINTER_26) }],
        remainingCourses: [
          // Failed courses stay remaining; passed and in-progress ones don't.
          {
            ...summary(cs2), creditHours: 4, courseType: "CORE", recommendedSemester: 2,
            offeringSeasons: ["SPRING"], prerequisites: [summary(cs1)],
          },
          {
            ...summary(ds), creditHours: 6, courseType: "CORE", recommendedSemester: 3,
            offeringSeasons: ["WINTER"], prerequisites: [summary(cs2)],
          },
        ],
      },
    });
  });

  test("reads the curriculum for the student's major and only available courses", async () => {
    await as(youssef, "/api/students/me/academic-history");

    expect(models.Course.find).toHaveBeenCalledWith({ majors: "CS", isAvailable: true });
  });

  test("a student with no enrollments sees the whole curriculum as remaining", async () => {
    const res = await as(coordinator, `/api/students/${laila._id}/academic-history`);

    expect(res.body.data.completedCourses).toEqual([]);
    expect(res.body.data.currentCourses).toEqual([]);
    expect(res.body.data.remainingCourses.map((c) => c.courseCode)).toEqual([
      "CSEN 102", "MATH 103", "CSEN 202", "MATH 203", "CSEN 301",
    ]);
  });
});
