const jwt = require("jsonwebtoken");
const request = require("supertest");

jest.mock("../src/models", () => ({ User: { findOne: jest.fn(), findById: jest.fn() } }));
jest.mock("../src/services/mandatoryRemoval.service", () => ({
  createRemovalRequest: jest.fn().mockResolvedValue({ id: "r1", reason: "MAKEUP_ELIGIBILITY", status: "PENDING" }),
  decideRemovalRequest: jest.fn().mockResolvedValue({ id: "r1", reason: "MAKEUP_ELIGIBILITY", status: "APPROVED" }),
}));

const query = (result) => {
  const q = { select: () => q, populate: () => q, lean: () => Promise.resolve(result), then: (ok, no) => Promise.resolve(result).then(ok, no) };
  return q;
};

const staff = (id, role) => ({ _id: id, fullName: "Staff", email: `${id}@guc.edu.eg`, role, isActive: true });
const advisor = staff("64b0000000000000000000a1", "ADVISOR");
const coordinator = staff("64b0000000000000000000c1", "COORDINATOR");
const admin = staff("64b0000000000000000000d1", "ADMINISTRATOR");

const STUDENT = "64b0000000000000000000b2";
const COURSE = "64b0000000000000000000e1";
const REQUEST = "64b0000000000000000000f1";
const createPath = `/api/students/${STUDENT}/mandatory-courses/${COURSE}/removal-requests`;
const decidePath = `/api/students/${STUDENT}/mandatory-courses/removal-requests/${REQUEST}`;

let app;
beforeEach(() => {
  jest.isolateModules(() => {
    const models = require("../src/models");
    app = require("../src/app");
    const users = [advisor, coordinator, admin];
    models.User.findById.mockImplementation((id) => query(users.find((u) => u._id === String(id)) ?? null));
  });
});

const as = (who, method, path) =>
  request(app)[method](path).set("Authorization", `Bearer ${jwt.sign({ sub: who._id, role: who.role }, process.env.JWT_SECRET)}`);

describe("POST .../removal-requests", () => {
  test("an advisor can request a removal with a valid reason", async () => {
    const res = await as(advisor, "post", createPath).send({ reason: "MAKEUP_ELIGIBILITY" });

    expect(res.status).toBe(201);
    expect(res.body.data.status).toBe("PENDING");
  });

  test.each([
    ["coordinator", coordinator],
    ["administrator", admin],
  ])("a %s cannot request one", async (_label, who) => {
    const res = await as(who, "post", createPath).send({ reason: "MAKEUP_ELIGIBILITY" });

    expect(res.status).toBe(403);
  });

  test("a missing or unknown reason is a 400", async () => {
    expect((await as(advisor, "post", createPath).send({})).status).toBe(400);
    expect((await as(advisor, "post", createPath).send({ reason: "BORED" })).status).toBe(400);
  });

  test("no token is a 401", async () => {
    expect((await request(app).post(createPath).send({ reason: "MAKEUP_ELIGIBILITY" })).status).toBe(401);
  });
});

describe("PATCH .../removal-requests/:requestId", () => {
  test("a coordinator can decide", async () => {
    const res = await as(coordinator, "patch", decidePath).send({ decision: "APPROVED" });

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe("APPROVED");
  });

  test("an advisor cannot decide", async () => {
    expect((await as(advisor, "patch", decidePath).send({ decision: "APPROVED" })).status).toBe(403);
  });

  test("an invalid decision is a 400", async () => {
    expect((await as(coordinator, "patch", decidePath).send({ decision: "MAYBE" })).status).toBe(400);
  });
});
