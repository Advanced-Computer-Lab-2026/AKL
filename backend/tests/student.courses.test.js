const jwt = require("jsonwebtoken");
const request = require("supertest");

const {
  AdvisingWorkflowStatus,
  NormalWorkflowStatus,
} = require("../src/models/enums");

jest.mock("../src/models", () => ({
  User: { findOne: jest.fn(), findById: jest.fn() },
  AcademicTerm: { findOne: jest.fn() },
  Schedule: { findOne: jest.fn() },
  Course: { find: jest.fn() },
}));

const JWT_SECRET = process.env.JWT_SECRET;
const CURRENT = { _id: "t-current", academicYear: "2026-2027", season: "WINTER" };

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

const account = (id, role, email, studentType) => ({
  _id: id,
  fullName: "Test User",
  email,
  role,
  isActive: true,
  ...(studentType && { studentProfile: { studentType } }),
});

const sara = account("64b0000000000000000000b1", "STUDENT", "sara@student.guc.edu.eg", "NORMAL");
const youssef = account("64b0000000000000000000b2", "STUDENT", "youssef@student.guc.edu.eg", "ADVISING");
const laila = account("64b0000000000000000000b3", "STUDENT", "laila@student.guc.edu.eg", "ADVISING");
const nada = account("64b0000000000000000000a1", "ADVISOR", "nada@guc.edu.eg");

// `courses` is the source of truth for code, name and credit hours.
const COURSES = {
  c1: { _id: "c1", code: "MATH 301", name: "Mathematics III", lectureHours: 8 },
  c2: { _id: "c2", code: "CSEN 301", name: "Data Structures and Algorithms", lectureHours: 6 },
  c3: { _id: "c3", code: "PHYSP 301", name: "Physics III (p)", lectureHours: 2 },
  c4: { _id: "c4", code: "CSEN 501", name: "Data Base I", lectureHours: 6, isAvailable: false },
  c5: { _id: "c5", code: "MATH 501", name: "Mathematics V", lectureHours: 4 },
};

// Schedules store only references (plus a stray creditHours that must be ignored).
const entry = (course) => ({ offering: `o-${course}`, course, creditHours: 99 });

const schedule = (student, overrides = {}) => ({
  student: student._id,
  term: CURRENT._id,
  scheduleType: "STANDARD",
  workflowStatus: "SCHEDULE_ASSIGNED",
  entries: [entry("c1"), entry("c2"), entry("c3")],
  ...overrides,
});

let app;
let models;
let currentTerm;
let schedules;

beforeEach(() => {
  currentTerm = CURRENT;
  schedules = [
    schedule(sara),
    schedule(youssef, {
      scheduleType: "ADVISING",
      workflowStatus: "PROCESSED",
      entries: [entry("c4"), entry("c5")],
    }),
    schedule(laila, {
      scheduleType: "ADVISING",
      workflowStatus: "DRAFT",
      entries: [entry("c4")],
    }),
  ];

  jest.isolateModules(() => {
    models = require("../src/models");
    app = require("../src/app");
  });

  const users = [sara, youssef, laila, nada];
  models.User.findById.mockImplementation((id) =>
    query(users.find((u) => u._id === String(id)) ?? null),
  );
  models.AcademicTerm.findOne.mockImplementation(() => query(currentTerm));
  // Behaves like the database: only returns a schedule matching student AND term.
  models.Schedule.findOne.mockImplementation((filter) =>
    query(
      schedules.find(
        (s) =>
          String(s.student) === String(filter.student) &&
          s.term === filter.term,
      ) ?? null,
    ),
  );
  models.Course.find.mockImplementation((filter) =>
    query(filter._id.$in.map((id) => COURSES[id]).filter(Boolean)),
  );
});

const tokenFor = (user) =>
  jwt.sign({ sub: user._id, role: user.role }, JWT_SECRET, { expiresIn: "15m" });

const getCourses = (user, path = "/api/students/me/courses") =>
  request(app).get(path).set("Authorization", `Bearer ${tokenFor(user)}`);

const EMPTY_TERM = { academicYear: "2026-2027", season: "WINTER" };

describe("GET /api/students/me/courses: access", () => {
  test("rejects a request without a token with 401", async () => {
    const res = await request(app).get("/api/students/me/courses");

    expect(res.status).toBe(401);
    expect(models.Schedule.findOne).not.toHaveBeenCalled();
  });

  test("rejects a non-student with 403", async () => {
    const res = await getCourses(nada);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe("FORBIDDEN");
    expect(models.Schedule.findOne).not.toHaveBeenCalled();
  });
});

describe("GET /api/students/me/courses: visible schedules", () => {
  test("normal student: list, total and emptyReason null; hours come from `courses`", async () => {
    const res = await getCourses(sara);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      success: true,
      data: {
        term: EMPTY_TERM,
        courses: [
          { courseId: "c2", courseCode: "CSEN 301", name: "Data Structures and Algorithms", creditHours: 6 },
          { courseId: "c1", courseCode: "MATH 301", name: "Mathematics III", creditHours: 8 },
          { courseId: "c3", courseCode: "PHYSP 301", name: "Physics III (p)", creditHours: 2 },
        ],
        totalCreditHours: 16,
        emptyReason: null,
      },
    });
    // The stray creditHours: 99 on the schedule entries is never used.
    expect(res.body.data.totalCreditHours).not.toBeGreaterThan(16);
  });

  test("advising student with a PROCESSED schedule sees their courses (including unavailable ones)", async () => {
    const res = await getCourses(youssef);

    expect(res.status).toBe(200);
    expect(res.body.data.courses.map((c) => c.courseCode)).toEqual([
      "CSEN 501",
      "MATH 501",
    ]);
    expect(res.body.data.totalCreditHours).toBe(10);
    expect(res.body.data.emptyReason).toBeNull();
  });

  test.each(Object.values(NormalWorkflowStatus))(
    "a normal student's schedule is visible in %s",
    async (workflowStatus) => {
      schedules = [schedule(sara, { workflowStatus })];

      const res = await getCourses(sara);

      expect(res.body.data.courses).toHaveLength(3);
      expect(res.body.data.emptyReason).toBeNull();
    },
  );

  test("every course item carries its Course id (used to open its details)", async () => {
    const res = await getCourses(youssef);

    expect(res.body.data.courses.map((c) => c.courseId)).toEqual(["c4", "c5"]);
  });

  test("loads all courses with ONE batched query", async () => {
    await getCourses(sara);

    expect(models.Course.find).toHaveBeenCalledTimes(1);
    expect(models.Course.find.mock.calls[0][0]).toEqual({
      _id: { $in: ["c1", "c2", "c3"] },
    });
  });
});

describe("GET /api/students/me/courses: hidden advising schedules", () => {
  test.each(
    Object.values(AdvisingWorkflowStatus).filter((s) => s !== "PROCESSED"),
  )("advising %s returns empty, total 0 and NOT_FINALIZED", async (workflowStatus) => {
    schedules = [
      schedule(youssef, { scheduleType: "ADVISING", workflowStatus }),
    ];

    const res = await getCourses(youssef);

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({
      term: EMPTY_TERM,
      courses: [],
      totalCreditHours: 0,
      emptyReason: "NOT_FINALIZED",
    });
    expect(models.Course.find).not.toHaveBeenCalled();
  });

  test("an advising student with no schedule document gets NOT_FINALIZED", async () => {
    schedules = [];

    const res = await getCourses(youssef);

    expect(res.body.data.emptyReason).toBe("NOT_FINALIZED");
    expect(res.body.data.courses).toEqual([]);
  });

  test("Laila's draft stays hidden even though it has courses", async () => {
    const res = await getCourses(laila);

    expect(res.body.data.emptyReason).toBe("NOT_FINALIZED");
    expect(res.body.data.totalCreditHours).toBe(0);
  });
});

describe("GET /api/students/me/courses: other empty states", () => {
  test("a normal student with no schedule gets NO_SCHEDULE", async () => {
    schedules = [];

    const res = await getCourses(sara);

    expect(res.body.data).toEqual({
      term: EMPTY_TERM,
      courses: [],
      totalCreditHours: 0,
      emptyReason: "NO_SCHEDULE",
    });
  });

  test("no current term returns term null and NO_TERM", async () => {
    currentTerm = null;

    const res = await getCourses(sara);

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({
      term: null,
      courses: [],
      totalCreditHours: 0,
      emptyReason: "NO_TERM",
    });
    expect(models.Schedule.findOne).not.toHaveBeenCalled();
  });

  test("a visible schedule with no courses gets EMPTY", async () => {
    schedules = [schedule(sara, { entries: [] })];

    const res = await getCourses(sara);

    expect(res.body.data.emptyReason).toBe("EMPTY");
    expect(res.body.data.courses).toEqual([]);
  });

  test("a schedule whose courses were all deleted gets EMPTY", async () => {
    schedules = [schedule(sara, { entries: [entry("gone")] })];

    const res = await getCourses(sara);

    expect(res.body.data.emptyReason).toBe("EMPTY");
  });

  test("a status that isn't on the visibility lists is hidden", async () => {
    schedules = [schedule(sara, { workflowStatus: "SOMETHING_NEW" })];

    const res = await getCourses(sara);

    expect(res.body.data.emptyReason).toBe("NO_SCHEDULE");
    expect(res.body.data.courses).toEqual([]);
  });
});

describe("GET /api/students/me/courses: isolation", () => {
  test("a schedule that only exists in an OLD term is never shown", async () => {
    schedules = [schedule(sara, { term: "t-old" })];

    const res = await getCourses(sara);

    expect(models.Schedule.findOne).toHaveBeenCalledWith({
      student: sara._id,
      term: "t-current",
    });
    expect(res.body.data.courses).toEqual([]);
    expect(res.body.data.emptyReason).toBe("NO_SCHEDULE");
  });

  test("the current term's schedule wins over an older one", async () => {
    schedules = [
      schedule(sara, { term: "t-old", entries: [entry("c5")] }),
      schedule(sara),
    ];

    const res = await getCourses(sara);

    expect(res.body.data.courses.map((c) => c.courseCode)).not.toContain("MATH 501");
    expect(res.body.data.totalCreditHours).toBe(16);
  });

  test("a student never receives another student's courses", async () => {
    const res = await getCourses(youssef);

    const codes = res.body.data.courses.map((c) => c.courseCode);
    expect(codes).toEqual(["CSEN 501", "MATH 501"]);
    expect(JSON.stringify(res.body)).not.toContain("MATH 301");
  });

  test("uses the JWT id and ignores a ?student= parameter", async () => {
    const res = await getCourses(
      youssef,
      `/api/students/me/courses?student=${sara._id}`,
    );

    expect(models.Schedule.findOne.mock.calls[0][0].student).toBe(youssef._id);
    expect(res.body.data.courses.map((c) => c.courseCode)).toEqual([
      "CSEN 501",
      "MATH 501",
    ]);
  });
});

describe("GET /api/students/me/courses: course lookups", () => {
  test("an entry whose course is missing is skipped without error", async () => {
    schedules = [schedule(sara, { entries: [entry("c1"), entry("gone"), entry("c2")] })];

    const res = await getCourses(sara);

    expect(res.status).toBe(200);
    expect(res.body.data.courses.map((c) => c.courseCode)).toEqual([
      "CSEN 301",
      "MATH 301",
    ]);
    expect(res.body.data.totalCreditHours).toBe(14);
  });

  test("an isAvailable: false course still appears", async () => {
    const res = await getCourses(youssef);

    expect(res.body.data.courses.map((c) => c.courseCode)).toContain("CSEN 501");
  });

  test("duplicate entries for one course are counted once", async () => {
    schedules = [
      schedule(sara, { entries: [entry("c1"), entry("c1"), entry("c2")] }),
    ];

    const res = await getCourses(sara);

    expect(res.body.data.courses).toHaveLength(2);
    expect(res.body.data.totalCreditHours).toBe(14);
  });
});

describe("dependencies not built yet", () => {
  test.todo("Req 30: assigning a student to a group creates a schedule that appears here");
  test.todo("Req 30: reassigning a student replaces the courses with no leftovers");
  test.todo("Req 128: the CSV course import does not duplicate courses");
  test.todo("Req 26: deleting an offering is blocked while schedules reference it");
  test.todo("Reqs 31 and 33 show the same course set as this page");
  test.todo("Req 81/82: an advising schedule appears only once PROCESSED and disappears on reopen");
  test.todo("Req 54: for an advising student the courses here equal the IN_PROGRESS enrollments in the academic history (once Req 81 defines that)");
});
