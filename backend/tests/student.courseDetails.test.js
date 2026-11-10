const jwt = require("jsonwebtoken");
const request = require("supertest");

jest.mock("../src/models", () => ({
  User: { findOne: jest.fn(), findById: jest.fn() },
  AcademicTerm: { findOne: jest.fn() },
  Schedule: { findOne: jest.fn() },
  Course: { find: jest.fn(), findById: jest.fn() },
  SlotGroup: { find: jest.fn() },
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

const account = (id, role, studentType) => ({
  _id: id,
  fullName: "Test User",
  email: `${id}@example.test`,
  role,
  isActive: true,
  ...(studentType && { studentProfile: { studentType } }),
});

const sara = account("64b0000000000000000000b1", "STUDENT", "NORMAL");
const youssef = account("64b0000000000000000000b2", "STUDENT", "ADVISING");
const laila = account("64b0000000000000000000b3", "STUDENT", "ADVISING");
const nada = account("64b0000000000000000000a1", "ADVISOR");

// Course ids are real-looking ObjectIds because the route validates them.
const MATH = "65c000000000000000000001"; // lecture + tutorial
const PHYSP = "65c000000000000000000002"; // lab only
const CSEN = "65c000000000000000000003"; // lecture + tutorial + lab
const BARE = "65c000000000000000000004"; // no slots assigned
const CSEN501 = "65c000000000000000000005"; // Youssef's
const MISSING = "65c0000000000000000000ff"; // in nobody's schedule

const COURSES = {
  [MATH]: { _id: MATH, code: "MATH 301", name: "Mathematics III", lectureHours: 8 },
  [PHYSP]: { _id: PHYSP, code: "PHYSP 301", name: "Physics III (p)", lectureHours: 2 },
  [CSEN]: { _id: CSEN, code: "CSEN 301", name: "Data Structures and Algorithms", lectureHours: 6 },
  [BARE]: { _id: BARE, code: "ELCT 301", name: "Electric Circuits I", lectureHours: 6 },
  [CSEN501]: { _id: CSEN501, code: "CSEN 501", name: "Data Base I", lectureHours: 6 },
};

const slot = (id, offering, type, extra = {}) => ({
  _id: id,
  offering,
  term: "t-current",
  type,
  groupNumber: type === "LECTURE" ? 1 : 2,
  day: "SUNDAY",
  startTime: "08:15",
  endTime: "09:45",
  room: "H1",
  maxCapacity: 250,
  assignedCount: 7,
  ...extra,
});

const SLOTS = {
  "math-lec": slot("math-lec", "o-math", "LECTURE", { day: "SATURDAY", room: "H1" }),
  "math-tut": slot("math-tut", "o-math", "TUTORIAL", { day: "SUNDAY", startTime: "10:00", endTime: "11:30", room: "C3.201" }),
  "physp-lab": slot("physp-lab", "o-physp", "LAB", { day: "TUESDAY", startTime: "11:45", endTime: "13:15", room: "Physics Lab 1" }),
  "csen-lec": slot("csen-lec", "o-csen", "LECTURE", { room: "H5" }),
  "csen-tut": slot("csen-tut", "o-csen", "TUTORIAL", { room: "C7.201" }),
  "csen-lab": slot("csen-lab", "o-csen", "LAB", { room: "C7.02" }),
  "csen501-lec": slot("csen501-lec", "o-csen501", "LECTURE", { room: "H8" }),
  // Bad references for the skip tests:
  "wrong-type": slot("wrong-type", "o-math", "LAB"),
  "wrong-offering": slot("wrong-offering", "o-csen", "LECTURE"),
  "wrong-term": slot("wrong-term", "o-math", "LECTURE", { term: "t-old" }),
  "other-lec": slot("other-lec", "o-math", "LECTURE", { room: "SECOND-ENTRY-ROOM" }),
};

const entry = (course, offering, slots = {}) => ({
  course,
  offering,
  lectureSlot: slots.lecture ?? null,
  tutorialSlot: slots.tutorial ?? null,
  labSlot: slots.lab ?? null,
});

const saraEntries = () => [
  entry(MATH, "o-math", { lecture: "math-lec", tutorial: "math-tut" }),
  entry(PHYSP, "o-physp", { lab: "physp-lab" }),
  entry(CSEN, "o-csen", { lecture: "csen-lec", tutorial: "csen-tut", lab: "csen-lab" }),
  entry(BARE, "o-bare"),
];

const schedule = (student, overrides = {}) => ({
  student: student._id,
  term: "t-current",
  scheduleType: "STANDARD",
  workflowStatus: "SCHEDULE_ASSIGNED",
  entries: saraEntries(),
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
      entries: [entry(CSEN501, "o-csen501", { lecture: "csen501-lec" })],
    }),
    schedule(laila, {
      scheduleType: "ADVISING",
      workflowStatus: "DRAFT",
      entries: [entry(MATH, "o-math", { lecture: "math-lec" })],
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
  models.Schedule.findOne.mockImplementation((filter) =>
    query(
      schedules.find(
        (s) => String(s.student) === String(filter.student) && s.term === filter.term,
      ) ?? null,
    ),
  );
  models.Course.findById.mockImplementation((id) => query(COURSES[String(id)] ?? null));
  models.SlotGroup.find.mockImplementation((filter) =>
    query(filter._id.$in.map((id) => SLOTS[String(id)]).filter(Boolean)),
  );
});

const tokenFor = (user) =>
  jwt.sign({ sub: user._id, role: user.role }, JWT_SECRET, { expiresIn: "15m" });

const getDetails = (user, courseId, suffix = "") =>
  request(app)
    .get(`/api/students/me/courses/${courseId}${suffix}`)
    .set("Authorization", `Bearer ${tokenFor(user)}`);

const TERM = { academicYear: "2026-2027", season: "WINTER" };

describe("GET /api/students/me/courses/:courseId: access", () => {
  test("401 without a token", async () => {
    const res = await request(app).get(`/api/students/me/courses/${MATH}`);

    expect(res.status).toBe(401);
  });

  test("403 for a non-student", async () => {
    const res = await getDetails(nada, MATH);

    expect(res.status).toBe(403);
    expect(models.Schedule.findOne).not.toHaveBeenCalled();
  });

  test.each(["not-an-id", "123", "zzzzzzzzzzzzzzzzzzzzzzzz"])(
    "400 for an invalid id (%s)",
    async (badId) => {
      const res = await getDetails(sara, badId);

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe("INVALID_ID");
      expect(models.Schedule.findOne).not.toHaveBeenCalled();
    },
  );
});

describe("GET /api/students/me/courses/:courseId: assigned slots", () => {
  test("normal student: lecture + tutorial course returns both, no lab", async () => {
    const res = await getDetails(sara, MATH);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      success: true,
      data: {
        term: TERM,
        course: { courseId: MATH, courseCode: "MATH 301", name: "Mathematics III", creditHours: 8 },
        lectures: [{ groupNumber: 1, day: "SATURDAY", startTime: "08:15", endTime: "09:45", room: "H1" }],
        tutorials: [{ groupNumber: 2, day: "SUNDAY", startTime: "10:00", endTime: "11:30", room: "C3.201" }],
        labs: [],
      },
    });
  });

  test("a lab-only course returns only labs", async () => {
    const res = await getDetails(sara, PHYSP);

    expect(res.body.data.lectures).toEqual([]);
    expect(res.body.data.tutorials).toEqual([]);
    expect(res.body.data.labs).toEqual([
      { groupNumber: 2, day: "TUESDAY", startTime: "11:45", endTime: "13:15", room: "Physics Lab 1" },
    ]);
  });

  test("a course with all three returns all three", async () => {
    const res = await getDetails(sara, CSEN);

    expect(res.body.data.lectures).toHaveLength(1);
    expect(res.body.data.tutorials).toHaveLength(1);
    expect(res.body.data.labs).toHaveLength(1);
  });

  test("a course with no assigned slots returns three empty lists without querying slots", async () => {
    const res = await getDetails(sara, BARE);

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ lectures: [], tutorials: [], labs: [] });
    expect(models.SlotGroup.find).not.toHaveBeenCalled();
  });

  test("advising student with a PROCESSED schedule gets their own slots", async () => {
    const res = await getDetails(youssef, CSEN501);

    expect(res.status).toBe(200);
    expect(res.body.data.course.courseCode).toBe("CSEN 501");
    expect(res.body.data.lectures).toEqual([
      { groupNumber: 1, day: "SUNDAY", startTime: "08:15", endTime: "09:45", room: "H8" },
    ]);
  });

  test("loads the slot groups in ONE batched query", async () => {
    await getDetails(sara, CSEN);

    expect(models.SlotGroup.find).toHaveBeenCalledTimes(1);
    expect(models.SlotGroup.find.mock.calls[0][0]).toEqual({
      _id: { $in: ["csen-lec", "csen-tut", "csen-lab"] },
    });
  });

  test("never exposes capacity, assignedCount, offering, term ids, instructors or _id", async () => {
    const res = await getDetails(sara, CSEN);
    const raw = JSON.stringify(res.body);

    for (const field of ["maxCapacity", "assignedCount", "offering", "instructor", "_id", "o-csen", "t-current"]) {
      expect(raw).not.toContain(field);
    }
  });
});

describe("GET /api/students/me/courses/:courseId: 404s", () => {
  const expect404 = (res) => {
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("COURSE_NOT_FOUND");
  };

  test("a course that isn't in the student's schedule", async () => {
    expect404(await getDetails(sara, MISSING));
  });

  test("another student's course looks exactly like a missing one", async () => {
    const res = await getDetails(sara, CSEN501);

    expect404(res);
    expect(JSON.stringify(res.body)).not.toContain("CSEN 501");
  });

  test.each(["DRAFT", "REOPENED", "READY_FOR_STUDENT_REVIEW", "NOT_STARTED"])(
    "an advising student with a %s schedule",
    async (workflowStatus) => {
      schedules = [
        schedule(youssef, {
          scheduleType: "ADVISING",
          workflowStatus,
          entries: [entry(CSEN501, "o-csen501", { lecture: "csen501-lec" })],
        }),
      ];

      expect404(await getDetails(youssef, CSEN501));
    },
  );

  test("Laila's draft course can't be opened", async () => {
    expect404(await getDetails(laila, MATH));
  });

  test("no current term", async () => {
    currentTerm = null;

    expect404(await getDetails(sara, MATH));
    expect(models.Schedule.findOne).not.toHaveBeenCalled();
  });

  test("a schedule that only exists in an OLD term is never used", async () => {
    schedules = [schedule(sara, { term: "t-old" })];

    const res = await getDetails(sara, MATH);

    expect404(res);
    expect(models.Schedule.findOne).toHaveBeenCalledWith({
      student: sara._id,
      term: "t-current",
    });
  });

  test("a course whose document no longer exists", async () => {
    const GONE = "65c0000000000000000000ee";
    schedules = [schedule(sara, { entries: [entry(GONE, "o-gone")] })];

    expect404(await getDetails(sara, GONE));
  });
});

describe("GET /api/students/me/courses/:courseId: bad slot references", () => {
  let warn;
  beforeEach(() => {
    warn = jest.spyOn(console, "warn").mockImplementation(() => {});
  });
  afterEach(() => warn.mockRestore());

  test.each([
    ["wrong type (a LAB in the lecture field)", { lecture: "wrong-type" }],
    ["wrong offering", { lecture: "wrong-offering" }],
    ["wrong term", { lecture: "wrong-term" }],
    ["dangling reference", { lecture: "does-not-exist" }],
  ])("skips a %s and logs a warning", async (_label, slots) => {
    schedules = [
      schedule(sara, {
        entries: [entry(MATH, "o-math", { ...slots, tutorial: "math-tut" })],
      }),
    ];

    const res = await getDetails(sara, MATH);

    expect(res.status).toBe(200);
    expect(res.body.data.lectures).toEqual([]);
    expect(res.body.data.tutorials).toHaveLength(1);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("Skipping lectureSlot"));
  });

  test("duplicate entries for one course use the first entry", async () => {
    schedules = [
      schedule(sara, {
        entries: [
          entry(MATH, "o-math", { lecture: "math-lec" }),
          entry(MATH, "o-math", { lecture: "other-lec" }),
        ],
      }),
    ];

    const res = await getDetails(sara, MATH);

    expect(res.body.data.lectures).toEqual([
      expect.objectContaining({ room: "H1" }),
    ]);
    expect(JSON.stringify(res.body)).not.toContain("SECOND-ENTRY-ROOM");
  });

  test("uses the JWT id and ignores a ?student= parameter", async () => {
    const res = await getDetails(sara, CSEN501, `?student=${youssef._id}`);

    expect(models.Schedule.findOne.mock.calls[0][0].student).toBe(sara._id);
    expect(res.status).toBe(404);
  });
});

describe("dependencies not built yet", () => {
  test.todo("Req 31: the weekly calendar shows the same slots as this popup");
  test.todo("Reqs 77-78: a slot change by the advisor is reflected here");
  test.todo("Req 48: an approved slot-change request is reflected here");
  test.todo("Req 37: a completed group swap is reflected here");
  test.todo("Several meetings per week per slot type, once the schema allows it");
});
