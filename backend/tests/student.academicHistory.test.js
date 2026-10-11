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

const math1 = { _id: "m1", majors: ["CS"], code: "MATH 103", name: "Mathematics I", lectureHours: 4, tutorialHours: 2, courseType: "CORE", recommendedSemester: 1, offeringSeasons: ["WINTER"], prerequisites: [] };
const cs1 = { _id: "cs1", majors: ["CS"], code: "CSEN 102", name: "Intro to CS", lectureHours: 2, tutorialHours: 2, courseType: "CORE", recommendedSemester: 1, offeringSeasons: ["WINTER"], prerequisites: [] };
const math2 = { _id: "m2", majors: ["CS", "DMET"], code: "MATH 203", name: "Mathematics II", lectureHours: 4, tutorialHours: 2, courseType: "CORE", recommendedSemester: 2, offeringSeasons: ["SPRING", "SUMMER"], prerequisites: [math1] };
const cs2 = { _id: "cs2", majors: ["CS"], code: "CSEN 202", name: "Programming II", lectureHours: 2, tutorialHours: 2, courseType: "CORE", recommendedSemester: 2, offeringSeasons: ["SPRING"], prerequisites: [cs1] };
const ds = { _id: "ds", majors: ["CS"], code: "CSEN 301", name: "Data Structures", lectureHours: 4, tutorialHours: 2, courseType: "CORE", recommendedSemester: 3, offeringSeasons: ["WINTER"], prerequisites: [cs2, null] };

const dmet = { _id: "dm", majors: ["DMET"], code: "DMET 501", name: "Media Design", lectureHours: 2, tutorialHours: 2, courseType: "CORE", recommendedSemester: 5, offeringSeasons: ["WINTER"], prerequisites: [] };
const retired = { _id: "old", majors: ["CS"], isAvailable: false, code: "CSEN 999", name: "Retired Course", lectureHours: 2, courseType: "ELECTIVE", recommendedSemester: 4, offeringSeasons: ["SPRING"], prerequisites: [] };
const otherFaculty = { _id: "ef", majors: ["CS"], faculty: "EMS", code: "EMS 201", name: "Engineering Management", lectureHours: 2, tutorialHours: 2, courseType: "HUMA", recommendedSemester: 4, offeringSeasons: ["WINTER"], prerequisites: [] };
const notTaken = { _id: "nt", majors: ["CS"], code: "CSEN 401", name: "Software Engineering", lectureHours: 2, tutorialHours: 2, courseType: "CORE", recommendedSemester: 4, offeringSeasons: ["WINTER"], prerequisites: [] };
const ALL_COURSES = [ds, math2, cs2, cs1, math1, dmet, retired, otherFaculty, notTaken];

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
  // Behaves like the two Course.find calls: registered courses by id, and the
  // curriculum by { faculty, majors, isAvailable: true } (faculty defaults to MET).
  models.Course.find.mockImplementation((filter) =>
    query(
      filter._id
        ? ALL_COURSES.filter((course) => filter._id.$in.includes(course._id))
        : ALL_COURSES.filter(
            (course) =>
              (course.faculty ?? "MET") === filter.faculty &&
              course.majors.includes(filter.majors) &&
              (course.isAvailable ?? true) === filter.isAvailable,
          ),
    ),
  );
  // By default there is no current term, so no registered courses.
  models.AcademicTerm.findOne.mockImplementation(() => query(null));
  models.Schedule.findOne.mockImplementation(() => query(null));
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
        // Current courses come only from the enrolled (registered) schedule; there is none here,
        // and the IN_PROGRESS enrollment is ignored.
        currentCourses: [],
        remainingCourses: [
          // Failed and not-yet-taken courses are remaining; passed ones aren't.
          {
            ...summary(cs2), creditHours: 4, courseType: "CORE", recommendedSemester: 2,
            offeringSeasons: ["SPRING"], prerequisites: [summary(cs1)],
          },
          {
            // IN_PROGRESS is no longer used, and math2 isn't in an enrolled schedule.
            ...summary(math2), creditHours: 6, courseType: "CORE", recommendedSemester: 2,
            offeringSeasons: ["SPRING", "SUMMER"], prerequisites: [summary(math1)],
          },
          {
            ...summary(ds), creditHours: 6, courseType: "CORE", recommendedSemester: 3,
            offeringSeasons: ["WINTER"], prerequisites: [summary(cs2)],
          },
          {
            ...summary(notTaken), creditHours: 4, courseType: "CORE", recommendedSemester: 4,
            offeringSeasons: ["WINTER"], prerequisites: [],
          },
        ],
      },
    });
  });

  test("remaining = curriculum (faculty, major, available) minus passed and enrolled courses", async () => {
    const SPRING_25 = { _id: "t0", academicYear: "2024-2025", season: "SPRING", termStart: new Date("2025-02-01") };
    models.CourseEnrollment.find.mockImplementation(() =>
      query([
        { course: cs2, term: SPRING_26, status: "FAILED", creditHours: 4, results: [] },       // remaining
        { course: ds, term: SPRING_26, status: "UNATTENDED", creditHours: 6, results: [] },    // remaining
        { course: cs1, term: SPRING_25, status: "FAILED", creditHours: 4, results: [] },       // passed later
        { course: cs1, term: WINTER_25, status: "PASSED", creditHours: 4, results: [] },
        { course: math2, term: WINTER_25, status: "UNATTENDED", creditHours: 6, results: [] }, // IN_PROGRESS is ignored
        { course: math2, term: WINTER_26, status: "IN_PROGRESS", creditHours: 6, results: [] },
        { course: dmet, term: WINTER_25, status: "FAILED", creditHours: 4, results: [] },      // other major
        { course: retired, term: WINTER_25, status: "FAILED", creditHours: 2, results: [] },   // deleted from catalogue
        { course: otherFaculty, term: WINTER_25, status: "FAILED", creditHours: 4, results: [] }, // other faculty
        { course: math1, term: WINTER_25, status: "PASSED", creditHours: 6, results: [] },     // passed only
      ]),
    );

    const res = await as(youssef, "/api/students/me/academic-history");

    expect(res.status).toBe(200);
    // Failed, unattended and never-taken CS courses of MET (an IN_PROGRESS enrollment
    // doesn't count); not passed, another major, another faculty, or deleted.
    expect(res.body.data.remainingCourses.map((c) => c.courseCode)).toEqual([
      "CSEN 202", "MATH 203", "CSEN 301", "CSEN 401",
    ]);
    expect(res.body.data.currentCourses).toEqual([]);
    expect(models.Course.find).toHaveBeenCalledWith({ faculty: "MET", majors: "CS", isAvailable: true });
  });

  test("uses the student's own faculty for remaining courses", async () => {
    const emsStudent = { ...youssef, studentProfile: { ...youssef.studentProfile, faculty: "EMS" } };
    models.User.findOne.mockImplementation(() => query(emsStudent));
    models.CourseEnrollment.find.mockImplementation(() =>
      query([
        { course: cs2, term: SPRING_26, status: "FAILED", creditHours: 4, results: [] },         // MET course
        { course: otherFaculty, term: WINTER_25, status: "FAILED", creditHours: 4, results: [] }, // EMS course
      ]),
    );

    const res = await as(coordinator, `/api/students/${youssef._id}/academic-history`);

    expect(res.body.data.remainingCourses.map((c) => c.courseCode)).toEqual(["EMS 201"]);
    expect(models.Course.find.mock.calls[0][0].faculty).toBe("EMS");
  });

  test("an unattended course is not completed; it stays under remaining", async () => {
    models.CourseEnrollment.find.mockImplementation(() =>
      query([
        { course: ds, term: SPRING_26, status: "UNATTENDED", creditHours: 6, results: [] },
        { course: cs1, term: WINTER_25, status: "PASSED", creditHours: 4, results: [result("REGULAR", "A", 1.0, true, "2026-01-10")] },
      ]),
    );

    const res = await as(youssef, "/api/students/me/academic-history");

    expect(res.body.data.completedCourses.map((c) => [c.courseCode, c.status])).toEqual([["CSEN 102", "PASSED"]]);
    expect(res.body.data.currentCourses).toEqual([]);
    expect(res.body.data.remainingCourses.map((c) => c.courseCode)).toContain("CSEN 301");
  });

  describe("registered courses (current-term schedule)", () => {
    const CURRENT_TERM = { _id: "t3", academicYear: "2026-2027", season: "WINTER" };
    const schedule = (workflowStatus, courses) => ({
      student: youssef._id,
      term: "t3",
      scheduleType: "ADVISING",
      workflowStatus,
      entries: courses.map((course) => ({ offering: `o-${course._id}`, course: course._id })),
    });

    beforeEach(() => {
      models.AcademicTerm.findOne.mockImplementation(() => query(CURRENT_TERM));
    });

    test("current courses are exactly the enrolled schedule's courses, and not remaining", async () => {
      models.Schedule.findOne.mockImplementation(() => query(schedule("PROCESSED", [math2, notTaken])));

      const res = await as(youssef, "/api/students/me/academic-history");

      const thisTerm = { academicYear: "2026-2027", season: "WINTER" };
      expect(res.body.data.currentCourses).toEqual([
        { ...summary(notTaken), creditHours: 4, term: thisTerm },
        { ...summary(math2), creditHours: 6, term: thisTerm },
      ]);
      const remaining = res.body.data.remainingCourses.map((c) => c.courseCode);
      expect(remaining).not.toContain("CSEN 401");
      expect(remaining).not.toContain("MATH 203");
    });

    test("an IN_PROGRESS enrollment that isn't in the enrolled schedule is not current", async () => {
      models.Schedule.findOne.mockImplementation(() => query(schedule("PROCESSED", [notTaken])));

      const res = await as(youssef, "/api/students/me/academic-history");

      // math2 is IN_PROGRESS in ENROLLMENTS but not in the schedule.
      expect(res.body.data.currentCourses.map((c) => c.courseCode)).toEqual(["CSEN 401"]);
      expect(res.body.data.remainingCourses.map((c) => c.courseCode)).toContain("MATH 203");
    });

    test("a schedule that isn't processed yet doesn't count as registered", async () => {
      models.Schedule.findOne.mockImplementation(() => query(schedule("DRAFT", [notTaken])));

      const res = await as(youssef, "/api/students/me/academic-history");

      expect(res.body.data.currentCourses).toEqual([]);
      expect(res.body.data.remainingCourses.map((c) => c.courseCode)).toContain("CSEN 401");
    });

    test("the coordinator sees the same current courses as the student", async () => {
      models.Schedule.findOne.mockImplementation(() => query(schedule("PROCESSED", [notTaken])));

      const mine = await as(youssef, "/api/students/me/academic-history");
      const staff = await as(coordinator, `/api/students/${youssef._id}/academic-history`);

      expect(staff.body.data).toEqual(mine.body.data);
      expect(mine.body.data.currentCourses.map((c) => c.courseCode)).toContain("CSEN 401");
    });
  });

  test("a student with no enrollments has their whole curriculum as remaining", async () => {
    const res = await as(coordinator, `/api/students/${laila._id}/academic-history`);

    expect(res.body.data.completedCourses).toEqual([]);
    expect(res.body.data.currentCourses).toEqual([]);
    expect(res.body.data.remainingCourses.map((c) => c.courseCode)).toEqual([
      "CSEN 102", "MATH 103", "CSEN 202", "MATH 203", "CSEN 301", "CSEN 401",
    ]);
  });

  test("the student's own view and a coordinator's view return the same history", async () => {
    const mine = await as(youssef, "/api/students/me/academic-history");
    const staff = await as(coordinator, `/api/students/${youssef._id}/academic-history`);

    expect(staff.body.data).toEqual(mine.body.data);
  });
});
