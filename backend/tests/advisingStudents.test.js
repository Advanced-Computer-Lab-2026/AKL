const jwt = require("jsonwebtoken");
const request = require("supertest");

jest.mock("../src/models", () => ({
  User: { findOne: jest.fn(), findById: jest.fn(), find: jest.fn() },
  AcademicTerm: { findOne: jest.fn() },
  Schedule: { findOne: jest.fn(), find: jest.fn() },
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

const staff = (id, role, fullName, advisingStatus) => ({
  _id: id,
  fullName,
  email: `${id}@guc.edu.eg`,
  role,
  isActive: true,
  ...(advisingStatus && { advisorProfile: { advisingStatus } }),
});

const nada = staff("64b0000000000000000000a1", "ADVISOR", "Nada Fawzy", "ACTIVE");
const omar = staff("64b0000000000000000000a2", "ADVISOR", "Omar Sherif", "ACTIVE");
const removed = staff("64b0000000000000000000a3", "ADVISOR", "Removed Advisor", "REMOVED");
const mona = staff("64b0000000000000000000c1", "COORDINATOR", "Mona Hassan");
const karim = staff("64b0000000000000000000d1", "ADMINISTRATOR", "Karim Adel");
const saraLogin = {
  _id: "64b0000000000000000000b9",
  fullName: "Sara Ahmed",
  email: "sara@student.guc.edu.eg",
  role: "STUDENT",
  isActive: true,
  studentProfile: { studentType: "NORMAL" },
};

// Populated advisor refs, as Mongoose populate returns them.
const nadaRef = { _id: nada._id, fullName: "Nada Fawzy" };
const omarRef = { _id: omar._id, fullName: "Omar Sherif" };

const advising = (id, fullName, studentId, advisorHistory, extra = {}) => ({
  _id: id,
  fullName,
  isActive: true,
  email: `${id}@student.guc.edu.eg`,
  passwordHash: "secret-hash",
  studentProfile: {
    studentId,
    studentType: "ADVISING",
    gpa: 3.2,
    advisorHistory,
  },
  ...extra,
});

const STUDENTS = [
  advising("s-youssef", "Youssef Ali", "55-4321", [{ advisor: nadaRef, endedAt: null }]),
  advising("s-tamer", "Tamer Wael", "56-30222", [{ advisor: nadaRef, endedAt: null }]),
  advising("s-farida", "Farida Samir", "59-30111", [{ advisor: omarRef, endedAt: null }]),
  advising("s-laila", "Laila Mahmoud", "61-23456", []),
  // Was Nada's, now Omar's: an ENDED assignment must not count as "mine".
  advising("s-hassan", "Hassan Ibrahim", "55-30444", [
    { advisor: nadaRef, endedAt: new Date("2026-09-15") },
    { advisor: omarRef, endedAt: null },
  ]),
  advising("s-malak", "Malak Nabil", "60-30555", [], { isActive: false }),
];

const schedule = (student, term, workflowStatus, blockingStep, statusUpdatedAt) => ({
  student,
  term,
  workflowStatus,
  blockingStep,
  statusUpdatedAt: statusUpdatedAt ? new Date(statusUpdatedAt) : undefined,
});

let app;
let models;
let currentTerm;
let schedules;
let students;

beforeEach(() => {
  currentTerm = CURRENT;
  students = STUDENTS;
  schedules = [
    schedule("s-youssef", "t-current", "PROCESSED", null, "2026-10-05T09:00:00Z"),
    schedule("s-tamer", "t-current", "READY_FOR_STUDENT_REVIEW", "Waiting for the student to review the schedule", "2026-10-06T09:00:00Z"),
    schedule("s-farida", "t-current", "PROCESSED", null, "2026-10-02T09:00:00Z"),
    schedule("s-laila", "t-current", "DRAFT", "Advisor to finish the draft", "2026-10-07T09:00:00Z"),
    // Hassan only has a schedule in an OLD term.
    schedule("s-hassan", "t-old", "PROCESSED", "old step", "2026-03-01T09:00:00Z"),
  ];

  jest.isolateModules(() => {
    models = require("../src/models");
    app = require("../src/app");
  });

  const logins = [nada, omar, removed, mona, karim, saraLogin];
  models.User.findById.mockImplementation((id) =>
    query(logins.find((u) => u._id === String(id)) ?? null),
  );
  models.User.find.mockImplementation(() => query(students));
  models.AcademicTerm.findOne.mockImplementation(() => query(currentTerm));
  models.Schedule.find.mockImplementation((filter) =>
    query(
      schedules.filter(
        (s) => s.term === filter.term && filter.student.$in.includes(s.student),
      ),
    ),
  );
});

const tokenFor = (user) =>
  jwt.sign({ sub: user._id, role: user.role }, JWT_SECRET, { expiresIn: "15m" });

const list = (user, path = "/api/advising-students") =>
  request(app).get(path).set("Authorization", `Bearer ${tokenFor(user)}`);

const names = (res) => res.body.data.students.map((s) => s.fullName);

describe("GET /api/advising-students: access", () => {
  test("401 without a token", async () => {
    const res = await request(app).get("/api/advising-students");
    expect(res.status).toBe(401);
  });

  test.each([
    ["a student", saraLogin],
    ["a coordinator", mona],
    ["an administrator", karim],
  ])("403 for %s", async (_label, user) => {
    const res = await list(user);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe("FORBIDDEN");
    expect(models.User.find).not.toHaveBeenCalled();
  });

  test("403 ADVISOR_NOT_ACTIVE for an advisor removed from the advising system", async () => {
    const res = await list(removed);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe("ADVISOR_NOT_ACTIVE");
    expect(models.User.find).not.toHaveBeenCalled();
  });
});

describe("GET /api/advising-students: the list", () => {
  test("lists every advising student, including other advisors' and unassigned ones", async () => {
    const res = await list(nada);

    expect(res.status).toBe(200);
    expect(res.body.data.students).toHaveLength(6);
    expect(names(res)).toEqual(
      expect.arrayContaining(["Farida Samir", "Laila Mahmoud", "Malak Nabil"]),
    );
  });

  test("asks only for advising students (normal students never appear)", async () => {
    await list(nada);

    expect(models.User.find).toHaveBeenCalledWith({
      role: "STUDENT",
      "studentProfile.studentType": "ADVISING",
    });
  });

  test("full row shape for one of my students", async () => {
    const res = await list(nada);
    const tamer = res.body.data.students.find((s) => s.fullName === "Tamer Wael");

    expect(tamer).toEqual({
      id: "s-tamer",
      fullName: "Tamer Wael",
      studentId: "56-30222",
      isActive: true,
      isMine: true,
      assignedAdvisor: { id: nada._id, fullName: "Nada Fawzy" },
      workflowStatus: "READY_FOR_STUDENT_REVIEW",
      blockingStep: "Waiting for the student to review the schedule",
      lastUpdatedAt: "2026-10-06T09:00:00.000Z",
    });
  });

  test("my students come first, each group newest update first, no update last", async () => {
    const res = await list(nada);

    expect(names(res)).toEqual([
      "Tamer Wael", // mine, Oct 6
      "Youssef Ali", // mine, Oct 5
      "Laila Mahmoud", // other, Oct 7
      "Farida Samir", // other, Oct 2
      "Hassan Ibrahim", // other, no current-term schedule
      "Malak Nabil", // other, no schedule
    ]);
    expect(res.body.data.counts).toEqual({ mine: 2, others: 4 });
  });

  test("isMine is relative to the logged-in advisor", async () => {
    const res = await list(omar);

    expect(res.body.data.students.filter((s) => s.isMine).map((s) => s.fullName)).toEqual(
      expect.arrayContaining(["Farida Samir", "Hassan Ibrahim"]),
    );
    expect(res.body.data.counts).toEqual({ mine: 2, others: 4 });
    expect(names(res).slice(0, 2).sort()).toEqual(["Farida Samir", "Hassan Ibrahim"]);
  });

  test("an ENDED past assignment does not count as mine", async () => {
    const res = await list(nada);
    const hassan = res.body.data.students.find((s) => s.fullName === "Hassan Ibrahim");

    expect(hassan.isMine).toBe(false);
    expect(hassan.assignedAdvisor).toEqual({ id: omar._id, fullName: "Omar Sherif" });
  });

  test("an unassigned student has assignedAdvisor null", async () => {
    const res = await list(nada);
    const laila = res.body.data.students.find((s) => s.fullName === "Laila Mahmoud");

    expect(laila.assignedAdvisor).toBeNull();
    expect(laila.isMine).toBe(false);
  });

  test("inactive students are included and flagged", async () => {
    const res = await list(nada);
    const malak = res.body.data.students.find((s) => s.fullName === "Malak Nabil");

    expect(malak.isActive).toBe(false);
  });
});

describe("GET /api/advising-students: schedules", () => {
  test("no schedule this term gives NOT_STARTED with no step and no date", async () => {
    const res = await list(nada);
    const malak = res.body.data.students.find((s) => s.fullName === "Malak Nabil");

    expect(malak).toMatchObject({
      workflowStatus: "NOT_STARTED",
      blockingStep: null,
      lastUpdatedAt: null,
    });
  });

  test("a schedule from an OLD term is never used", async () => {
    const res = await list(nada);
    const hassan = res.body.data.students.find((s) => s.fullName === "Hassan Ibrahim");

    expect(hassan).toMatchObject({ workflowStatus: "NOT_STARTED", blockingStep: null, lastUpdatedAt: null });
    expect(models.Schedule.find.mock.calls[0][0].term).toBe("t-current");
  });

  test("with no current term every student is NOT_STARTED and schedules aren't queried", async () => {
    currentTerm = null;

    const res = await list(nada);

    expect(res.status).toBe(200);
    expect(res.body.data.term).toBeNull();
    expect(res.body.data.students.every((s) => s.workflowStatus === "NOT_STARTED")).toBe(true);
    expect(models.Schedule.find).not.toHaveBeenCalled();
  });

  test("no advising students at all returns an empty list", async () => {
    students = [];

    const res = await list(nada);

    expect(res.body.data).toMatchObject({ students: [], counts: { mine: 0, others: 0 } });
  });

  test("batched: one user query and one schedule query", async () => {
    await list(nada);

    expect(models.User.find).toHaveBeenCalledTimes(1);
    expect(models.Schedule.find).toHaveBeenCalledTimes(1);
  });

  test("never returns email, GPA, password hashes or OTP data", async () => {
    const res = await list(nada);
    const raw = JSON.stringify(res.body);

    for (const leak of ["email", "gpa", "passwordHash", "secret-hash", "otp", "advisorHistory"]) {
      expect(raw).not.toContain(leak);
    }
  });

  test("ignores any ?advisor= parameter: 'mine' comes from the token", async () => {
    const res = await list(nada, `/api/advising-students?advisor=${omar._id}`);

    expect(res.body.data.counts.mine).toBe(2);
    expect(names(res).slice(0, 2)).toEqual(["Tamer Wael", "Youssef Ali"]);
  });
});
