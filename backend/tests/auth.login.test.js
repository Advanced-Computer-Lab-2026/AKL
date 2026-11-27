const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const request = require("supertest");

jest.mock("../src/models", () => ({
  // updateOne records a student's login streak.
  User: { findOne: jest.fn(), findById: jest.fn(), updateOne: jest.fn() },
  AcademicTerm: { findOne: jest.fn() },
  Schedule: { findOne: jest.fn() },
}));

const PASSWORD = "Correct-Password-1";
const PASSWORD_HASH = bcrypt.hashSync(PASSWORD, 4);
const JWT_SECRET = process.env.JWT_SECRET;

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

const advisingStudent = {
  _id: "64b000000000000000000001",
  fullName: "Youssef Ali",
  email: "youssef.ali@student.guc.edu.eg",
  role: "STUDENT",
  isActive: true,
  passwordHash: PASSWORD_HASH,
  studentProfile: {
    studentId: "55-4321",
    studentType: "ADVISING",
    faculty: "MET",
    major: "CS",
    currentSemester: 3,
    studyGroup: "T12",
    gpa: 3.92,
    academicStanding: "PROBATION",
    advisingReason: "PROBATION",
    advisorHistory: [
      {
        advisor: { fullName: "Nada Fawzy", email: "nada.fawzy@guc.edu.eg" },
        assignedAt: new Date("2026-09-01"),
      },
    ],
  },
};

const normalStudent = {
  _id: "64b000000000000000000004",
  fullName: "Sara Ahmed",
  email: "sara.ahmed@student.guc.edu.eg",
  role: "STUDENT",
  isActive: true,
  passwordHash: PASSWORD_HASH,
  studentProfile: {
    studentId: "58-12345",
    studentType: "NORMAL",
    faculty: "MET",
    major: "CS",
    currentSemester: 5,
    studyGroup: "T5",
    gpa: 1.84,
    academicStanding: "GOOD_ACADEMIC_STANDING",
    advisorHistory: [],
  },
};

const inactiveStudent = {
  ...advisingStudent,
  _id: "64b000000000000000000002",
  email: "hana.tarek@student.guc.edu.eg",
  isActive: false,
};

const studentOnStaffDomain = {
  ...advisingStudent,
  _id: "64b000000000000000000003",
  email: "youssef.ali@guc.edu.eg",
};

let app;
let models;

beforeEach(() => {
  // Fresh app per test: new rate-limit counter and fresh model mocks.
  jest.isolateModules(() => {
    models = require("../src/models");
    app = require("../src/app");
  });

  const users = [
    advisingStudent,
    normalStudent,
    inactiveStudent,
    studentOnStaffDomain,
  ];
  models.User.findOne.mockImplementation(({ email }) =>
    query(users.find((user) => user.email === email) ?? null),
  );
  models.User.findById.mockImplementation((id) =>
    query(users.find((user) => user._id === String(id)) ?? null),
  );
  models.AcademicTerm.findOne.mockImplementation(() => query(null));
  models.Schedule.findOne.mockImplementation(() => query(null));
});

const login = (body) => request(app).post("/api/auth/login").send(body);

describe("POST /api/auth/login", () => {
  test("returns a token and the full safe profile on success", async () => {
    const res = await login({
      email: "  Youssef.Ali@Student.GUC.edu.eg ",
      password: PASSWORD,
    });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);

    const { token, user } = res.body.data;
    expect(jwt.verify(token, JWT_SECRET)).toMatchObject({
      sub: advisingStudent._id,
      role: "STUDENT",
    });
    expect(user).toMatchObject({
      id: advisingStudent._id,
      fullName: "Youssef Ali",
      email: advisingStudent.email,
      role: "STUDENT",
      isActive: true,
      studentProfile: {
        studentId: "55-4321",
        studentType: "ADVISING",
        studyGroup: "T12",
        academicStanding: "PROBATION",
        advisingReason: "PROBATION",
        scheduleStatus: "NOT_STARTED",
        assignedAdvisor: { fullName: "Nada Fawzy", email: "nada.fawzy@guc.edu.eg" },
      },
    });

    const raw = JSON.stringify(res.body);
    expect(raw).not.toContain("passwordHash");
    expect(raw).not.toContain(PASSWORD_HASH);
    expect(raw).not.toMatch(/otp/i);
    expect(raw).not.toContain("advisorHistory");
  });

  test("rejects a wrong password with a generic 401", async () => {
    const res = await login({ email: advisingStudent.email, password: "nope" });

    expect(res.status).toBe(401);
    expect(res.body.error).toMatchObject({
      message: "Wrong email or password.",
      code: "INVALID_CREDENTIALS",
    });
  });

  test("rejects an unknown email with the same generic 401", async () => {
    const res = await login({
      email: "nobody@student.guc.edu.eg",
      password: PASSWORD,
    });

    expect(res.status).toBe(401);
    expect(res.body.error.message).toBe("Wrong email or password.");
  });

  test("rejects an inactive account with 403 after the password is verified", async () => {
    const res = await login({ email: inactiveStudent.email, password: PASSWORD });

    expect(res.status).toBe(403);
    expect(res.body.error).toMatchObject({
      message: "Account is deactivated. Contact the administration.",
      code: "ACCOUNT_INACTIVE",
    });
  });

  test("does not reveal an inactive account when the password is wrong", async () => {
    const res = await login({ email: inactiveStudent.email, password: "nope" });

    expect(res.status).toBe(401);
  });

  test("returns 400 with field-level errors for an invalid body", async () => {
    const res = await login({ email: "not-an-email", password: "" });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
    expect(res.body.error.details.fieldErrors).toEqual({
      email: expect.any(Array),
      password: expect.any(Array),
    });
  });

  test("rejects a role/domain mismatch with the generic 401 and logs the reason", async () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});

    const res = await login({
      email: studentOnStaffDomain.email,
      password: PASSWORD,
    });

    expect(res.status).toBe(401);
    expect(res.body.error.message).toBe("Wrong email or password.");
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining("email domain does not match role"),
    );
    expect(warn.mock.calls.flat().join(" ")).not.toContain(PASSWORD_HASH);
    warn.mockRestore();
  });

  test("rate-limits after 10 attempts with a readable 429", async () => {
    for (let attempt = 0; attempt < 10; attempt += 1) {
      const res = await login({});
      expect(res.status).toBe(400);
    }

    const res = await login({});
    expect(res.status).toBe(429);
    expect(res.body.error).toMatchObject({
      code: "TOO_MANY_ATTEMPTS",
      message: expect.stringMatching(/too many attempts/i),
    });
  });
});

describe("schedule status in the profile", () => {
  const scheduleStatusAfterLogin = async (student) => {
    const res = await login({ email: student.email, password: PASSWORD });
    return res.body.data.user.studentProfile.scheduleStatus;
  };

  test("a normal student with no current term gets NOT_ASSIGNED", async () => {
    expect(await scheduleStatusAfterLogin(normalStudent)).toBe("NOT_ASSIGNED");
  });

  test("a normal student whose term has started but has no schedule gets NOT_ASSIGNED", async () => {
    models.AcademicTerm.findOne.mockImplementation(() => query({ _id: "t1" }));

    expect(await scheduleStatusAfterLogin(normalStudent)).toBe("NOT_ASSIGNED");
  });

  test("a normal student with a schedule gets its own status", async () => {
    models.AcademicTerm.findOne.mockImplementation(() => query({ _id: "t1" }));
    models.Schedule.findOne.mockImplementation(() =>
      query({ workflowStatus: "SWAP_COMPLETED" }),
    );

    expect(await scheduleStatusAfterLogin(normalStudent)).toBe("SWAP_COMPLETED");
  });

  test("an advising student with no schedule still gets NOT_STARTED", async () => {
    expect(await scheduleStatusAfterLogin(advisingStudent)).toBe("NOT_STARTED");
  });

  test("NOT_ASSIGNED is derived: it is not a stored workflow status", () => {
    const { NormalWorkflowStatus } = require("../src/models/enums");

    expect(Object.values(NormalWorkflowStatus)).not.toContain("NOT_ASSIGNED");
  });
});

describe("GET /api/auth/me", () => {
  const tokenFor = (user) =>
    jwt.sign({ sub: user._id, role: user.role }, JWT_SECRET, { expiresIn: "15m" });

  test("returns the same profile shape for a valid token", async () => {
    const res = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${tokenFor(advisingStudent)}`);

    expect(res.status).toBe(200);
    expect(res.body.data.user).toMatchObject({
      id: advisingStudent._id,
      role: "STUDENT",
      studentProfile: {
        studentId: "55-4321",
        assignedAdvisor: { fullName: "Nada Fawzy", email: "nada.fawzy@guc.edu.eg" },
      },
    });
    expect(JSON.stringify(res.body)).not.toContain("passwordHash");
  });

  test("rejects an invalid token with 401", async () => {
    const res = await request(app)
      .get("/api/auth/me")
      .set("Authorization", "Bearer not-a-real-token");

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe("INVALID_TOKEN");
  });

  test("rejects a missing token with 401", async () => {
    const res = await request(app).get("/api/auth/me");

    expect(res.status).toBe(401);
  });

  test("rejects a live token for a deactivated user with 403", async () => {
    const res = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${tokenFor(inactiveStudent)}`);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe("ACCOUNT_INACTIVE");
  });
});
