// Access rules for /api/students after combining the student self-service
// routes (Reqs 32, 33) and the staff student-management routes in one router.
const jwt = require("jsonwebtoken");
const request = require("supertest");

jest.mock("../src/models", () => ({
  User: { findOne: jest.fn(), findById: jest.fn(), aggregate: jest.fn(), findOneAndUpdate: jest.fn() },
  AcademicTerm: { findOne: jest.fn() },
  Schedule: { findOne: jest.fn() },
  Course: { find: jest.fn(), findById: jest.fn() },
  SlotGroup: { find: jest.fn() },
}));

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

const user = (id, role, extra = {}) => ({ _id: id, fullName: "Test", email: `${id}@x.test`, role, isActive: true, ...extra });
const student = user("64b0000000000000000000b1", "STUDENT", { studentProfile: { studentType: "NORMAL" } });
const coordinator = user("64b0000000000000000000c1", "COORDINATOR");
const admin = user("64b0000000000000000000d1", "ADMINISTRATOR");
const advisor = user("64b0000000000000000000a1", "ADVISOR");

let app;
let models;

beforeEach(() => {
  jest.isolateModules(() => {
    models = require("../src/models");
    app = require("../src/app");
  });
  const users = [student, coordinator, admin, advisor];
  models.User.findById.mockImplementation((id) => query(users.find((u) => u._id === String(id)) ?? null));
  models.AcademicTerm.findOne.mockImplementation(() => query(null)); // no current term
  models.User.aggregate.mockResolvedValue([{ data: [], count: [] }]);
});

const as = (who, method, path) =>
  request(app)[method](path).set(
    "Authorization",
    `Bearer ${jwt.sign({ sub: who._id, role: who.role }, process.env.JWT_SECRET)}`,
  );

describe("/api/students access after the merge", () => {
  test("a student can open their own courses (not blocked by the staff routes)", async () => {
    const res = await as(student, "get", "/api/students/me/courses");

    expect(res.status).toBe(200);
    expect(res.body.data.emptyReason).toBe("NO_TERM");
  });

  test("a student can request a course's details (404 here: no current term)", async () => {
    const res = await as(student, "get", "/api/students/me/courses/65c000000000000000000001");

    expect(res.status).toBe(404);
  });

  test.each([
    ["coordinator", coordinator],
    ["administrator", admin],
    ["advisor", advisor],
  ])("a %s cannot use the student-only /me/courses routes", async (_label, who) => {
    expect((await as(who, "get", "/api/students/me/courses")).status).toBe(403);
  });

  test.each([
    ["coordinator", coordinator],
    ["administrator", admin],
  ])("a %s can still list students", async (_label, who) => {
    const res = await as(who, "get", "/api/students");

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ success: true, data: [] });
  });

  test.each([
    ["coordinator", coordinator],
    ["administrator", admin],
  ])("a %s can open a student detail route", async (_label, who) => {
    // This request looks up ONE student, so the aggregate finds nobody (the
    // shared mock above returns the list-shaped result).
    models.User.aggregate.mockResolvedValueOnce([]);
    const res = await as(
      who,
      "get",
      "/api/students/64b0000000000000000000b1",
    );

    // The mock has no student record; 404 confirms authorization passed.
    expect(res.status).toBe(404);
  });

  test.each([
    ["student", student],
    ["advisor", advisor],
  ])("a %s cannot list or open students", async (_label, who) => {
    expect((await as(who, "get", "/api/students")).status).toBe(403);
    expect((await as(who, "get", "/api/students/64b0000000000000000000b1")).status).toBe(403);
  });

  test.each([
    ["student", student],
    ["advisor", advisor],
    ["coordinator", coordinator],
  ])("a %s cannot change a student's account status", async (_label, who) => {
    const res = await as(
      who,
      "patch",
      "/api/students/64b0000000000000000000b1/account-status",
    ).send({ isActive: false });

    expect(res.status).toBe(403);
  });

  test("an administrator can deactivate a student by setting isActive to false", async () => {
    const updatedStudent = {
      _id: "64b0000000000000000000b1",
      fullName: "Test Student",
      email: "student@student.guc.edu.eg",
      role: "STUDENT",
      isActive: false,
    };
    models.User.findOneAndUpdate.mockReturnValue({
      select: () => ({ lean: () => Promise.resolve(updatedStudent) }),
    });

    const res = await as(
      admin,
      "patch",
      "/api/students/64b0000000000000000000b1/account-status",
    ).send({ isActive: false });

    expect(res.status).toBe(200);
    expect(res.body.data.isActive).toBe(false);
    expect(models.User.findOneAndUpdate).toHaveBeenCalledWith(
      { _id: "64b0000000000000000000b1", role: "STUDENT" },
      { $set: { isActive: false } },
      { new: true, runValidators: true },
    );
  });

  test("no token on any /students route is 401", async () => {
    expect((await request(app).get("/api/students")).status).toBe(401);
    expect((await request(app).get("/api/students/me/courses")).status).toBe(401);
  });
});
