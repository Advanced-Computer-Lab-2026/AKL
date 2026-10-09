const jwt = require("jsonwebtoken");
const request = require("supertest");

jest.mock("../src/models", () => ({
  User: { findById: jest.fn() },
  AcademicTerm: { findOne: jest.fn() },
  SchedulingPreference: { findOne: jest.fn() },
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

const youssef = {
  _id: "64b0000000000000000000b2",
  fullName: "Youssef Ali",
  email: "youssef@student.guc.edu.eg",
  role: "STUDENT",
  isActive: true,
  studentProfile: { studentType: "ADVISING" },
};
const sara = {
  ...youssef,
  _id: "64b0000000000000000000b1",
  studentProfile: { studentType: "NORMAL" },
};
const advisor = {
  _id: "64b0000000000000000000a1",
  fullName: "Advisor",
  email: "a@guc.edu.eg",
  role: "ADVISOR",
  isActive: true,
};

const OPEN_TERM = {
  _id: "t-current",
  academicYear: "2026-2027",
  season: "WINTER",
  advisingDeadline: new Date("2099-01-01T00:00:00Z"),
};
const CLOSED_TERM = { ...OPEN_TERM, advisingDeadline: new Date("2000-01-01T00:00:00Z") };

const math1 = { _id: "507f1f77bcf86cd799439011", code: "MATH 301", name: "Mathematics III" };

// Stored out of priority order, to check the response ranks them.
const PREFS_DOC = {
  items: [
    { _id: "i3", kind: "PREFERRED_TIME_RANGE", priority: 3, day: "SUNDAY", startTime: "10:00", endTime: "12:00" },
    { _id: "i1", kind: "PREFERRED_GROUP", priority: 1, course: math1, slotType: "LECTURE", groupNumber: 2 },
    { _id: "i2", kind: "AVOIDED_DAY", priority: 2, day: "MONDAY" },
  ],
  note: "mornings only please",
  submittedAt: new Date("2026-09-01T10:00:00Z"),
  updatedAt: new Date("2026-09-02T12:30:00Z"),
};

let app;
let models;
let currentTerm;
let storedDoc;

beforeEach(() => {
  currentTerm = OPEN_TERM;
  storedDoc = null;

  jest.isolateModules(() => {
    models = require("../src/models");
    app = require("../src/app");
  });

  const users = [youssef, sara, advisor];
  models.User.findById.mockImplementation((id) =>
    query(users.find((u) => u._id === String(id)) ?? null),
  );
  models.AcademicTerm.findOne.mockImplementation(() => query(currentTerm));
  models.SchedulingPreference.findOne.mockImplementation(() => query(storedDoc));
});

const as = (who) =>
  request(app)
    .get("/api/students/me/scheduling-preferences")
    .set("Authorization", `Bearer ${jwt.sign({ sub: who._id, role: who.role }, process.env.JWT_SECRET)}`);

describe("GET /api/students/me/scheduling-preferences: access", () => {
  test("rejects a request without a token with 401", async () => {
    const res = await request(app).get("/api/students/me/scheduling-preferences");
    expect(res.status).toBe(401);
  });

  test("a normal student gets 403", async () => {
    const res = await as(sara);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe("FORBIDDEN");
    expect(models.SchedulingPreference.findOne).not.toHaveBeenCalled();
  });

  test("an advisor cannot use the student-only route", async () => {
    const res = await as(advisor);
    expect(res.status).toBe(403);
  });
});

describe("GET /api/students/me/scheduling-preferences: content", () => {
  test("returns the term, its deadline and the saved items ranked by priority", async () => {
    storedDoc = PREFS_DOC;
    const res = await as(youssef);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      success: true,
      data: {
        term: {
          academicYear: "2026-2027",
          season: "WINTER",
          advisingDeadline: OPEN_TERM.advisingDeadline.toISOString(),
        },
        isOpen: true,
        preferences: {
          items: [
            {
              kind: "PREFERRED_GROUP",
              priority: 1,
              course: { courseId: math1._id, courseCode: "MATH 301", name: "Mathematics III" },
              slotType: "LECTURE",
              groupNumber: 2,
            },
            { kind: "AVOIDED_DAY", priority: 2, day: "MONDAY" },
            { kind: "PREFERRED_TIME_RANGE", priority: 3, day: "SUNDAY", startTime: "10:00", endTime: "12:00" },
          ],
          note: "mornings only please",
          submittedAt: PREFS_DOC.submittedAt.toISOString(),
          updatedAt: PREFS_DOC.updatedAt.toISOString(),
        },
      },
    });
  });

  test("nothing submitted yet: preferences is null and submitting is open", async () => {
    const res = await as(youssef);

    expect(res.status).toBe(200);
    expect(res.body.data.isOpen).toBe(true);
    expect(res.body.data.preferences).toBeNull();
  });

  test("after the advising deadline: isOpen is false, saved preferences still shown", async () => {
    currentTerm = CLOSED_TERM;
    storedDoc = PREFS_DOC;
    const res = await as(youssef);

    expect(res.status).toBe(200);
    expect(res.body.data.isOpen).toBe(false);
    expect(res.body.data.preferences.items).toHaveLength(3);
  });

  test("no current term: 200 with term null and submitting closed", async () => {
    currentTerm = null;
    const res = await as(youssef);

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ term: null, isOpen: false, preferences: null });
    expect(models.SchedulingPreference.findOne).not.toHaveBeenCalled();
  });
});
