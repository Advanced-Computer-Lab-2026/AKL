const jwt = require("jsonwebtoken");
const request = require("supertest");

jest.mock("../src/models", () => ({
  User: { findById: jest.fn() },
  AcademicTerm: { findOne: jest.fn() },
  Schedule: { findOne: jest.fn() },
  ExtraHoursRequest: { find: jest.fn(), findOne: jest.fn() },
}));

/** Chainable stand-in for a Mongoose query that resolves to `result`. */
const query = (result) => {
  const q = {
    select: () => q,
    sort: () => q,
    session: () => q,
    lean: () => Promise.resolve(result),
    then: (resolve, reject) => Promise.resolve(result).then(resolve, reject),
  };
  return q;
};

const student = (id, studentType) => ({
  _id: id,
  role: "STUDENT",
  isActive: true,
  studentProfile: {
    studentType,
    currentSemester: 5,
    academicStanding: "GOOD_ACADEMIC_STANDING",
  },
});
const advising = student("64b0000000000000000000b1", "ADVISING");
const normal = student("64b0000000000000000000b4", "NORMAL");
const coordinator = { _id: "64b0000000000000000000c1", role: "COORDINATOR", isActive: true };

const TERM = { academicYear: "2026-2027", season: "WINTER" };

let app;
let models;

beforeEach(() => {
  jest.isolateModules(() => {
    models = require("../src/models");
    app = require("../src/app");
  });
  const users = [advising, normal, coordinator];
  models.User.findById.mockImplementation((id) =>
    query(users.find((u) => u._id === String(id)) ?? null),
  );
  models.AcademicTerm.findOne.mockImplementation(() => query(TERM));
  models.Schedule.findOne.mockImplementation(() => query(null));
});

const as = (who, path) =>
  request(app)
    .get(path)
    .set(
      "Authorization",
      `Bearer ${jwt.sign({ sub: who._id, role: who.role }, process.env.JWT_SECRET)}`,
    );

describe("GET /api/students/me/term", () => {
  test.each([advising, normal])("returns the term in progress to a student", async (who) => {
    const res = await as(who, "/api/students/me/term");

    expect(res.body).toEqual({ success: true, data: TERM });
  });

  test("returns null between terms", async () => {
    models.AcademicTerm.findOne.mockImplementation(() => query(null));

    const res = await as(normal, "/api/students/me/term");

    expect(res.body).toEqual({ success: true, data: null });
  });

  test("staff can read the same dates", async () => {
    const res = await as(coordinator, "/api/students/me/term");

    expect(res.body).toEqual({ success: true, data: TERM });
  });
});

