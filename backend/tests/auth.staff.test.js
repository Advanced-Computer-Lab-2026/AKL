const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const request = require("supertest");

jest.mock("../src/models", () => ({
  User: { findOne: jest.fn(), findById: jest.fn() },
  AcademicTerm: { findOne: jest.fn() },
  Schedule: { findOne: jest.fn() },
}));

const PASSWORD = "Correct-Password-1";
const PASSWORD_HASH = bcrypt.hashSync(PASSWORD, 4);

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

const advisorProfile = {
  advisingStatus: "ACTIVE",
  addedAt: new Date("2026-09-01"),
  addedBy: "64b000000000000000000008",
};

const staff = [
  { id: "64b0000000000000000000a1", role: "ADVISOR", email: "nada.fawzy@guc.edu.eg", fullName: "Nada Fawzy", advisorProfile },
  { id: "64b0000000000000000000a2", role: "COORDINATOR", email: "mona.hassan@guc.edu.eg", fullName: "Mona Hassan" },
  { id: "64b0000000000000000000a3", role: "ADMINISTRATOR", email: "karim.adel@guc.edu.eg", fullName: "Karim Adel" },
].map(({ id, ...user }) => ({
  _id: id,
  isActive: true,
  passwordHash: PASSWORD_HASH,
  ...user,
}));

const inactiveAdvisor = {
  ...staff[0],
  _id: "64b0000000000000000000a4",
  email: "omar.sherif@guc.edu.eg",
  isActive: false,
};

const advisorOnStudentDomain = {
  ...staff[0],
  _id: "64b0000000000000000000a5",
  email: "nada@student.guc.edu.eg",
};

let app;

beforeEach(() => {
  let models;
  jest.isolateModules(() => {
    models = require("../src/models");
    app = require("../src/app");
  });
  const users = [...staff, inactiveAdvisor, advisorOnStudentDomain];
  models.User.findOne.mockImplementation(({ email }) =>
    query(users.find((user) => user.email === email) ?? null),
  );
  models.User.findById.mockImplementation((id) =>
    query(users.find((user) => user._id === String(id)) ?? null),
  );
});

const login = (body) => request(app).post("/api/auth/login").send(body);

describe.each(staff.map((user) => [user.role, user]))("%s login", (role, user) => {
  test("succeeds with a role-only profile and no student data", async () => {
    const res = await login({ email: user.email, password: PASSWORD });

    expect(res.status).toBe(200);
    expect(res.body.data.user).toEqual({
      id: user._id,
      fullName: user.fullName,
      email: user.email,
      role,
      isActive: true,
    });
    expect(jwt.verify(res.body.data.token, process.env.JWT_SECRET)).toMatchObject({
      sub: user._id,
      role,
    });

    const raw = JSON.stringify(res.body);
    expect(raw).not.toContain("passwordHash");
    expect(raw).not.toContain("studentProfile");
    expect(raw).not.toContain("advisorProfile");
  });

  test("/me returns the same profile for a valid token", async () => {
    const token = jwt.sign({ sub: user._id, role }, process.env.JWT_SECRET);
    const res = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.user).toMatchObject({ id: user._id, role, email: user.email });
  });

  test("wrong password gives the generic 401", async () => {
    const res = await login({ email: user.email, password: "nope" });

    expect(res.status).toBe(401);
    expect(res.body.error.message).toBe("Invalid email or password");
  });
});

describe("staff edge cases", () => {
  test("an inactive advisor gets 403 and a live token stops working", async () => {
    const res = await login({ email: inactiveAdvisor.email, password: PASSWORD });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe("ACCOUNT_INACTIVE");

    const token = jwt.sign({ sub: inactiveAdvisor._id, role: "ADVISOR" }, process.env.JWT_SECRET);
    const me = await request(app).get("/api/auth/me").set("Authorization", `Bearer ${token}`);
    expect(me.status).toBe(403);
  });

  test("an advisor on the student domain is refused with the generic 401", async () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    const res = await login({ email: advisorOnStudentDomain.email, password: PASSWORD });

    expect(res.status).toBe(401);
    expect(res.body.error.message).toBe("Invalid email or password");
    warn.mockRestore();
  });
});
