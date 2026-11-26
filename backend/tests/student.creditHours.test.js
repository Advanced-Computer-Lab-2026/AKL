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
    populate: () => q,
    session: () => q,
    lean: () => Promise.resolve(result),
    then: (resolve, reject) => Promise.resolve(result).then(resolve, reject),
  };
  return q;
};

const staffUser = (id, role, extra = {}) => ({
  _id: id,
  fullName: "Staff",
  email: `${id}@guc.edu.eg`,
  role,
  isActive: true,
  ...extra,
});
const advisor = staffUser("64b0000000000000000000a1", "ADVISOR", {
  advisorProfile: { advisingStatus: "ACTIVE" },
});
const removedAdvisor = staffUser("64b0000000000000000000a2", "ADVISOR", {
  advisorProfile: { advisingStatus: "REMOVED" },
});
const coordinator = staffUser("64b0000000000000000000c1", "COORDINATOR");
const admin = staffUser("64b0000000000000000000d1", "ADMINISTRATOR");

const student = (id, studentType, profile = {}) => ({
  _id: id,
  fullName: `Student ${id}`,
  email: `${id}@student.guc.edu.eg`,
  role: "STUDENT",
  isActive: true,
  studentProfile: {
    studentType,
    major: "CS",
    currentSemester: 5,
    academicStanding: "GOOD_ACADEMIC_STANDING",
    gpa: 2.5,
    ...profile,
  },
});
// Semester 5, good standing: 30 h allowance. Has a draft with a settled request.
const omar = student("64b0000000000000000000b1", "ADVISING");
// Semester 3 on probation: ceil(34 * 0.75) = 26 h. No draft yet.
const mona = student("64b0000000000000000000b2", "ADVISING", {
  currentSemester: 3,
  academicStanding: "PROBATION",
});
// Semester 2: no allowance defined.
const ali = student("64b0000000000000000000b3", "ADVISING", {
  currentSemester: 2,
});
const sara = student("64b0000000000000000000b4", "NORMAL");

const TERM = {
  _id: "64b0000000000000000000e1",
  termStart: new Date("2026-09-01"),
};
const OMAR_DRAFT = {
  _id: "64b0000000000000000000f1",
  student: omar._id,
  entries: [],
};

let app;
let models;

beforeEach(() => {
  jest.isolateModules(() => {
    models = require("../src/models");
    app = require("../src/app");
  });

  const users = [
    advisor,
    removedAdvisor,
    coordinator,
    admin,
    omar,
    mona,
    ali,
    sara,
  ];
  models.User.findById.mockImplementation((id) =>
    query(users.find((u) => u._id === String(id)) ?? null),
  );
  models.AcademicTerm.findOne.mockImplementation(() => query(TERM));
  models.Schedule.findOne.mockImplementation((filter) =>
    query(String(filter.student) === omar._id ? OMAR_DRAFT : null),
  );
  // Only approved, activated requests are counted as extra hours.
  models.ExtraHoursRequest.find.mockImplementation(() =>
    query([{ requestedHours: 3 }]),
  );
  models.ExtraHoursRequest.findOne.mockImplementation(() => query(null));
});

const as = (who, path) =>
  request(app)
    .get(path)
    .set(
      "Authorization",
      `Bearer ${jwt.sign({ sub: who._id, role: who.role }, process.env.JWT_SECRET)}`,
    );

const path = (who) => `/api/students/${who._id}/credit-hours`;

describe("GET /api/students/:studentId/credit-hours: access", () => {
  test("rejects a request without a token with 401", async () => {
    expect((await request(app).get(path(omar))).status).toBe(401);
  });

  test.each([
    ["an active advisor", advisor],
    ["a coordinator", coordinator],
  ])("%s can view an advising student's hours", async (_label, who) => {
    expect((await as(who, path(omar))).status).toBe(200);
  });

  test.each([
    ["an administrator", admin],
    ["an advising student (even for themselves)", omar],
    ["a normal student", sara],
    ["a removed advisor", removedAdvisor],
  ])("%s is not allowed", async (_label, who) => {
    const res = await as(who, path(omar));

    expect(res.status).toBe(403);
    expect(models.Schedule.findOne).not.toHaveBeenCalled();
  });

  test("a normal student's id is a 404", async () => {
    const res = await as(advisor, path(sara));

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("STUDENT_NOT_FOUND");
  });

  test("a malformed id is a 400", async () => {
    const res = await as(advisor, "/api/students/not-an-id/credit-hours");

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("INVALID_STUDENT_ID");
  });
});

describe("GET /api/students/:studentId/credit-hours: content", () => {
  test("returns the standard allowance and settled extra hours", async () => {
    models.ExtraHoursRequest.findOne.mockImplementation(() =>
      query({ requestedHours: 4 }),
    );

    const res = await as(advisor, path(omar));

    expect(res.body).toEqual({
      success: true,
      data: {
        allowed: 30,
        extra: 3,
        pendingExtra: 4,
        maxHours: 34,
        probation: false,
      },
    });
    expect(models.ExtraHoursRequest.find).toHaveBeenCalledWith(
      expect.objectContaining({
        schedule: OMAR_DRAFT._id,
        decision: "APPROVED",
        activatedAt: { $exists: true },
      }),
    );
  });

  test("a probation student without a draft has a reduced allowance and no extra", async () => {
    const res = await as(coordinator, path(mona));

    expect(res.body.data).toEqual({
      allowed: 26,
      extra: 0,
      pendingExtra: 0,
      maxHours: 34,
      probation: true,
    });
    expect(models.ExtraHoursRequest.find).not.toHaveBeenCalled();
  });

  test("semesters 1-2 have no defined allowance", async () => {
    const res = await as(advisor, path(ali));

    expect(res.status).toBe(200);
    expect(res.body.data.allowed).toBeNull();
  });

  test("404 NO_ACTIVE_TERM when no term has started", async () => {
    models.AcademicTerm.findOne.mockImplementation(() => query(null));

    const res = await as(advisor, path(omar));

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("NO_ACTIVE_TERM");
  });
});
