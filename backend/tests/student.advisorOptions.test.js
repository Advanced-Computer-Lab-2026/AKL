// The student list's "assigned advisor" filter: the endpoint that lists every
// advisor, and the fix that makes an assignment without an endedAt count as current.
const jwt = require("jsonwebtoken");
const request = require("supertest");

jest.mock("../src/models", () => ({
  User: { findById: jest.fn(), find: jest.fn(), aggregate: jest.fn() },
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

const person = (id, role, extra = {}) => ({
  _id: id,
  fullName: `Person ${id.slice(-2)}`,
  email: `${id}@x.test`,
  role,
  isActive: true,
  ...extra,
});

const coordinator = person("64b0000000000000000000c1", "COORDINATOR");
const admin = person("64b0000000000000000000d1", "ADMINISTRATOR");
const advisor = person("64b0000000000000000000a1", "ADVISOR", {
  advisorProfile: { advisingStatus: "ACTIVE" },
});
const student = person("64b0000000000000000000b1", "STUDENT", {
  studentProfile: { studentType: "NORMAL" },
});

const advisorsInDb = [
  { _id: "a-omar", fullName: "Omar Sherif", advisorProfile: { advisingStatus: "ACTIVE" } },
  { _id: "a-zeina", fullName: "Zeina Fouad", advisorProfile: { advisingStatus: "REMOVED" } },
  { _id: "a-nada", fullName: "Nada Fawzy", advisorProfile: { advisingStatus: "ACTIVE" } },
];

let app;
let models;

beforeEach(() => {
  jest.isolateModules(() => {
    models = require("../src/models");
    app = require("../src/app");
  });
  const logins = [coordinator, admin, advisor, student];
  models.User.findById.mockImplementation((id) =>
    query(logins.find((u) => u._id === String(id)) ?? null),
  );
  models.User.find.mockImplementation(() => query(advisorsInDb));
  models.AcademicTerm.findOne.mockImplementation(() => query(null));
  models.User.aggregate.mockResolvedValue([{ data: [], count: [] }]);
});

const as = (who, path) =>
  request(app)
    .get(path)
    .set("Authorization", `Bearer ${jwt.sign({ sub: who._id, role: who.role }, process.env.JWT_SECRET)}`);

describe("GET /api/students/advisor-options", () => {
  test.each([
    ["coordinator", coordinator],
    ["administrator", admin],
  ])("a %s gets every advisor, by name, with removed ones flagged", async (_label, who) => {
    const res = await as(who, "/api/students/advisor-options");

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([
      { id: "a-nada", fullName: "Nada Fawzy", isRemoved: false },
      { id: "a-omar", fullName: "Omar Sherif", isRemoved: false },
      { id: "a-zeina", fullName: "Zeina Fouad", isRemoved: true },
    ]);
  });

  test("it lists advisors from the database, so a new advisor appears with no code change", async () => {
    advisorsInDb.push({ _id: "a-new", fullName: "Adam New", advisorProfile: { advisingStatus: "ACTIVE" } });

    const res = await as(coordinator, "/api/students/advisor-options");
    advisorsInDb.pop();

    expect(res.body.data.map((a) => a.fullName)).toContain("Adam New");
  });

  test("it asks only for users with the advisor role", async () => {
    await as(admin, "/api/students/advisor-options");

    expect(models.User.find).toHaveBeenCalledWith({ role: "ADVISOR" });
  });

  test.each([
    ["student", student],
    ["advisor", advisor],
  ])("a %s gets 403", async (_label, who) => {
    expect((await as(who, "/api/students/advisor-options")).status).toBe(403);
  });

  test("401 without a token", async () => {
    expect((await request(app).get("/api/students/advisor-options")).status).toBe(401);
  });

  test("'advisor-options' is not mistaken for a student id", async () => {
    await as(coordinator, "/api/students/advisor-options");

    expect(models.User.aggregate).not.toHaveBeenCalled();
  });
});

describe("student list: an assignment with no endedAt is the current advisor", () => {
  test("the pipeline treats a missing endedAt as null ($ifNull)", async () => {
    await as(coordinator, "/api/students");

    const pipeline = JSON.stringify(models.User.aggregate.mock.calls[0][0]);
    expect(pipeline).toContain('{"$ifNull":["$$assignment.endedAt",null]}');
    // The old condition compared the raw field, which never matches a missing one.
    expect(pipeline).not.toContain('{"$eq":["$$assignment.endedAt",null]}');
  });
});
