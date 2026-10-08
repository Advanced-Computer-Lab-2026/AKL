const jwt = require("jsonwebtoken");
const request = require("supertest");

jest.mock("../src/models", () => ({
  User: { findOne: jest.fn(), findById: jest.fn() },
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
  studentProfile: { studentId, studentType, advisorHistory: [] },
});
const youssef = student("64b0000000000000000000b2", "55-4321", "ADVISING");
const laila = student("64b0000000000000000000b3", "55-1111", "ADVISING");
const sara = student("64b0000000000000000000b1", "58-12345", "NORMAL");

const CURRENT_TERM = { _id: "t-current", academicYear: "2026-2027", season: "WINTER" };

const math1 = { _id: "507f1f77bcf86cd799439011", code: "MATH 301", name: "Mathematics III" };

const PREFS_DOC = {
  items: [
    { kind: "AVOIDED_DAY", priority: 2, day: "MONDAY" },
    { kind: "PREFERRED_GROUP", priority: 1, course: math1, slotType: "LECTURE", groupNumber: 2 },
    { kind: "PREFERRED_TIME_RANGE", priority: 3, day: "SUNDAY", startTime: "10:00", endTime: "12:00" },
  ],
  note: "mornings only please",
  submittedAt: new Date("2026-09-01T00:00:00Z"),
  updatedAt: new Date("2026-09-05T00:00:00Z"),
};

let app;
let models;
let currentTerm;
let storedDoc;

beforeEach(() => {
  currentTerm = CURRENT_TERM;
  storedDoc = null;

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
  models.AcademicTerm.findOne.mockImplementation(() => query(currentTerm));
  models.SchedulingPreference.findOne.mockImplementation(() => query(storedDoc));
});

const as = (who, path) =>
  request(app)
    .get(path)
    .set("Authorization", `Bearer ${jwt.sign({ sub: who._id, role: who.role }, process.env.JWT_SECRET)}`);

describe("GET /api/students/:studentId/scheduling-preferences: access", () => {
  test("rejects a request without a token with 401", async () => {
    const res = await request(app).get(`/api/students/${youssef._id}/scheduling-preferences`);
    expect(res.status).toBe(401);
  });

  test.each([
    ["advisor", advisor],
    ["coordinator", coordinator],
  ])("a %s can view any advising student's preferences", async (_label, who) => {
    storedDoc = PREFS_DOC;
    const res = await as(who, `/api/students/${youssef._id}/scheduling-preferences`);

    expect(res.status).toBe(200);
    expect(res.body.data.student.id).toBe(youssef._id);
  });

  test("a student cannot use this route", async () => {
    const res = await as(sara, `/api/students/${youssef._id}/scheduling-preferences`);
    expect(res.status).toBe(403);
  });

  test("an administrator cannot use this route", async () => {
    const res = await as(admin, `/api/students/${youssef._id}/scheduling-preferences`);
    expect(res.status).toBe(403);
  });

  test("a normal student's id is a 404", async () => {
    const res = await as(advisor, `/api/students/${sara._id}/scheduling-preferences`);

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("STUDENT_NOT_FOUND");
  });

  test("a malformed id is a 400", async () => {
    const res = await as(advisor, "/api/students/not-an-id/scheduling-preferences");

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("INVALID_STUDENT_ID");
  });
});

describe("GET /api/students/:studentId/scheduling-preferences: content", () => {
  test("returns items ranked by priority, the note and last update time", async () => {
    storedDoc = PREFS_DOC;
    const res = await as(advisor, `/api/students/${youssef._id}/scheduling-preferences`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      success: true,
      data: {
        student: { id: youssef._id, fullName: "Student 55-4321", studentId: "55-4321" },
        term: { academicYear: "2026-2027", season: "WINTER" },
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

  test("a student who submitted nothing yet: preferences is null, not an error", async () => {
    storedDoc = null;
    const res = await as(coordinator, `/api/students/${laila._id}/scheduling-preferences`);

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({
      student: { id: laila._id, fullName: "Student 55-1111", studentId: "55-1111" },
      term: { academicYear: "2026-2027", season: "WINTER" },
      preferences: null,
    });
  });

  test("no current term: 200 with term and preferences both null", async () => {
    currentTerm = null;
    const res = await as(advisor, `/api/students/${youssef._id}/scheduling-preferences`);

    expect(res.status).toBe(200);
    expect(res.body.data.term).toBeNull();
    expect(res.body.data.preferences).toBeNull();
    expect(models.SchedulingPreference.findOne).not.toHaveBeenCalled();
  });
});
