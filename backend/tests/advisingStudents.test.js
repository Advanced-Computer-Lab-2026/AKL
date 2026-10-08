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

const nadaRef = { _id: nada._id, fullName: "Nada Fawzy" };
const omarRef = { _id: omar._id, fullName: "Omar Sherif" };

const advising = (id, fullName, studentId, advisorHistory, extra = {}) => ({
  _id: id,
  fullName,
  isActive: true,
  email: `${id}@student.guc.edu.eg`,
  passwordHash: "secret-hash",
  studentProfile: { studentId, studentType: "ADVISING", gpa: 3.2, advisorHistory },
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

// `staleBlockingStep` imitates the old stored field: it must be ignored.
const schedule = (student, term, workflowStatus, staleBlockingStep, statusUpdatedAt) => ({
  student,
  term,
  scheduleType: "ADVISING",
  workflowStatus,
  ...(staleBlockingStep && { blockingStep: staleBlockingStep }),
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

const list = (user, qs = "") =>
  request(app)
    .get(`/api/advising-students${qs}`)
    .set("Authorization", `Bearer ${tokenFor(user)}`);

const names = (res) => res.body.data.map((s) => s.fullName);

describe("GET /api/advising-students: access", () => {
  test("401 without a token", async () => {
    expect((await request(app).get("/api/advising-students")).status).toBe(401);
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

describe("GET /api/advising-students: views", () => {
  test("defaults to MY students, newest update first", async () => {
    const res = await list(nada);

    expect(res.status).toBe(200);
    expect(names(res)).toEqual(["Tamer Wael", "Youssef Ali"]);
    expect(res.body.data.every((s) => s.isMine)).toBe(true);
    expect(res.body.meta).toMatchObject({
      scope: "mine",
      page: 1,
      limit: 10,
      total: 2,
      totalPages: 1,
      counts: { mine: 2, others: 4 },
      term: { academicYear: "2026-2027", season: "WINTER" },
    });
  });

  test("scope=others lists everyone else: other advisors' and unassigned students", async () => {
    const res = await list(nada, "?scope=others");

    expect(names(res)).toEqual([
      "Laila Mahmoud", // Oct 7
      "Farida Samir", // Oct 2
      "Hassan Ibrahim", // no current-term schedule, by name
      "Malak Nabil", // no schedule, by name
    ]);
    expect(res.body.data.some((s) => s.isMine)).toBe(false);
    expect(res.body.meta).toMatchObject({ scope: "others", total: 4 });
  });

  test("full row shape: ID, full name, GUC email, advisor, status, blocking step, last update", async () => {
    const res = await list(nada);

    expect(res.body.data[0]).toEqual({
      id: "s-tamer",
      studentId: "56-30222",
      fullName: "Tamer Wael",
      email: "s-tamer@student.guc.edu.eg",
      isActive: true,
      isMine: true,
      assignedAdvisor: { id: nada._id, fullName: "Nada Fawzy" },
      workflowStatus: "READY_FOR_STUDENT_REVIEW",
      blockingStep: { by: "STUDENT", text: "Waiting for the student to review the schedule" },
      lastUpdatedAt: "2026-10-06T09:00:00.000Z",
    });
  });

  test("the blocking step is derived from the status, never read from the database", async () => {
    schedules = [
      schedule("s-tamer", "t-current", "PENDING_APPROVAL", "stale stored text", "2026-10-06T09:00:00Z"),
      schedule("s-youssef", "t-current", "PROCESSED", "stale stored text", "2026-10-05T09:00:00Z"),
    ];

    const res = await list(nada);
    const byName = Object.fromEntries(res.body.data.map((s) => [s.fullName, s.blockingStep]));

    expect(byName["Tamer Wael"]).toEqual({ by: "COORDINATOR", text: "Waiting for coordinator approval" });
    expect(byName["Youssef Ali"]).toBeNull();
    expect(JSON.stringify(res.body)).not.toContain("stale stored text");
  });

  test("'mine' is relative to the logged-in advisor", async () => {
    const res = await list(omar);

    expect(names(res).sort()).toEqual(["Farida Samir", "Hassan Ibrahim"]);
    expect(res.body.meta.counts).toEqual({ mine: 2, others: 4 });
  });

  test("an ENDED past assignment does not count as mine", async () => {
    const res = await list(nada, "?scope=others");
    const hassan = res.body.data.find((s) => s.fullName === "Hassan Ibrahim");

    expect(hassan.isMine).toBe(false);
    expect(hassan.assignedAdvisor).toEqual({ id: omar._id, fullName: "Omar Sherif" });
  });

  test("unassigned students have assignedAdvisor null; inactive ones are flagged", async () => {
    const res = await list(nada, "?scope=others");
    const laila = res.body.data.find((s) => s.fullName === "Laila Mahmoud");
    const malak = res.body.data.find((s) => s.fullName === "Malak Nabil");

    expect(laila.assignedAdvisor).toBeNull();
    expect(malak.isActive).toBe(false);
  });

  test("ignores any ?advisor= parameter: 'mine' comes from the token", async () => {
    const res = await list(nada, `?advisor=${omar._id}`);

    expect(names(res)).toEqual(["Tamer Wael", "Youssef Ali"]);
  });
});

describe("GET /api/advising-students: pagination", () => {
  // 12 unassigned students -> "others" needs two pages of 10.
  const many = Array.from({ length: 12 }, (_, i) =>
    advising(`s-x${String(i).padStart(2, "0")}`, `Student ${String(i).padStart(2, "0")}`, `60-500${String(i).padStart(2, "0")}`, []),
  );

  test("10 per page by default, with page 2 holding the rest", async () => {
    students = many;

    const first = await list(nada, "?scope=others");
    const second = await list(nada, "?scope=others&page=2");

    expect(first.body.data).toHaveLength(10);
    expect(first.body.meta).toMatchObject({ page: 1, limit: 10, total: 12, totalPages: 2 });
    expect(second.body.data).toHaveLength(2);
    expect(second.body.meta).toMatchObject({ page: 2, total: 12, totalPages: 2 });

    const seen = [...names(first), ...names(second)];
    expect(new Set(seen).size).toBe(12);
  });

  test("a page past the end returns the last page", async () => {
    students = many;

    const res = await list(nada, "?scope=others&page=9");

    expect(res.body.meta.page).toBe(2);
    expect(res.body.data).toHaveLength(2);
  });

  test("limit can be changed", async () => {
    students = many;

    const res = await list(nada, "?scope=others&limit=5");

    expect(res.body.data).toHaveLength(5);
    expect(res.body.meta).toMatchObject({ limit: 5, totalPages: 3 });
  });

  test("an empty view is page 1 of 1 with no rows", async () => {
    students = many; // nobody is Nada's

    const res = await list(nada);

    expect(res.body.data).toEqual([]);
    expect(res.body.meta).toMatchObject({ page: 1, total: 0, totalPages: 1, counts: { mine: 0, others: 12 } });
  });

  test.each([
    ["?scope=everyone", "scope"],
    ["?page=0", "page"],
    ["?page=abc", "page"],
    ["?limit=0", "limit"],
    ["?limit=1000", "limit"],
  ])("400 with a field error for %s", async (qs, field) => {
    const res = await list(nada, qs);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
    expect(res.body.error.details.fieldErrors[field]).toBeDefined();
  });
});

describe("GET /api/advising-students: schedules", () => {
  test("no schedule this term gives NOT_STARTED with no step and no date", async () => {
    const res = await list(nada, "?scope=others");
    const malak = res.body.data.find((s) => s.fullName === "Malak Nabil");

    // No schedule counts as NOT_STARTED; Malak has no advisor, so it waits on the coordinator.
    expect(malak).toMatchObject({
      workflowStatus: "NOT_STARTED",
      blockingStep: { by: "COORDINATOR", text: "Waiting for an advisor to be assigned" },
      lastUpdatedAt: null,
    });
  });

  test("a schedule from an OLD term is never used", async () => {
    const res = await list(nada, "?scope=others");
    const hassan = res.body.data.find((s) => s.fullName === "Hassan Ibrahim");

    // Old term ignored -> NOT_STARTED; Hassan has an advisor, so it waits on the advisor.
    expect(hassan).toMatchObject({
      workflowStatus: "NOT_STARTED",
      blockingStep: { by: "ADVISOR", text: "Waiting for the advisor to start the draft" },
      lastUpdatedAt: null,
    });
    expect(models.Schedule.find.mock.calls[0][0].term).toBe("t-current");
  });

  test("with no current term every student is NOT_STARTED and schedules aren't queried", async () => {
    currentTerm = null;

    const res = await list(nada, "?scope=others");

    expect(res.status).toBe(200);
    expect(res.body.meta.term).toBeNull();
    expect(res.body.data.every((s) => s.workflowStatus === "NOT_STARTED")).toBe(true);
    expect(models.Schedule.find).not.toHaveBeenCalled();
  });

  test("asks only for advising students, in one user query and one schedule query", async () => {
    await list(nada);

    expect(models.User.find).toHaveBeenCalledTimes(1);
    expect(models.User.find).toHaveBeenCalledWith({
      role: "STUDENT",
      "studentProfile.studentType": "ADVISING",
    });
    expect(models.Schedule.find).toHaveBeenCalledTimes(1);
  });

  test("never returns GPA, password hashes, OTP data or raw advisor history", async () => {
    const res = await list(nada, "?scope=others");
    const raw = JSON.stringify(res.body);

    for (const leak of ["gpa", "passwordHash", "secret-hash", "otp", "advisorHistory"]) {
      expect(raw).not.toContain(leak);
    }
  });
});

describe("GET /api/advising-students: search (Req 37)", () => {
  const found = (res) => res.body.data.map((s) => s.fullName).sort();

  test.each([
    ["full student ID", "55-30444", ["Hassan Ibrahim"]],
    ["part of an ID", "30444", ["Hassan Ibrahim"]],
    ["ID without the dash", "5530444", ["Hassan Ibrahim"]],
    ["full GUC email", "s-laila@student.guc.edu.eg", ["Laila Mahmoud"]],
    ["part of an email", "s-malak", ["Malak Nabil"]],
    ["name, any case", "fARIDA", ["Farida Samir"]],
    ["name words in any order", "ibrahim hassan", ["Hassan Ibrahim"]],
  ])("finds by %s (%s), across ALL advising students", async (_label, q, expected) => {
    // Nada's "others" view: none of these are her students.
    const res = await list(nada, `?scope=others&q=${encodeURIComponent(q)}`);

    expect(res.status).toBe(200);
    expect(found(res)).toEqual(expected);
    expect(res.body.meta.search).toBe(q);
  });

  test("covers both views: counts report the matches in each", async () => {
    // "wael" only matches Tamer Wael, who is one of Nada's students.
    const res = await list(nada, "?q=wael");

    expect(found(res)).toEqual(["Tamer Wael"]);
    expect(res.body.meta.counts).toEqual({ mine: 1, others: 0 });
  });

  test("a match in the other view is reported even when this view has none", async () => {
    const res = await list(nada, "?scope=mine&q=farida");

    expect(res.body.data).toEqual([]);
    expect(res.body.meta.counts).toEqual({ mine: 0, others: 1 });
  });

  test("no match anywhere: empty list and zero counts", async () => {
    const res = await list(nada, "?scope=others&q=99-99999");

    expect(res.body.data).toEqual([]);
    expect(res.body.meta).toMatchObject({ total: 0, totalPages: 1, counts: { mine: 0, others: 0 } });
  });

  test("blank or space-only search shows everyone", async () => {
    const res = await list(nada, "?scope=others&q=%20%20");

    expect(res.body.data).toHaveLength(4);
    expect(res.body.meta.search).toBe("");
  });

  test("special characters are treated as plain text, never as a pattern", async () => {
    const res = await list(nada, `?scope=others&q=${encodeURIComponent("(.*")}`);

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);
  });

  test("search works with pagination", async () => {
    students = Array.from({ length: 12 }, (_, i) =>
      advising(`s-x${String(i).padStart(2, "0")}`, `Student ${String(i).padStart(2, "0")}`, `60-500${String(i).padStart(2, "0")}`, []),
    );

    const res = await list(nada, "?scope=others&q=student&page=2");

    expect(res.body.meta).toMatchObject({ page: 2, total: 12, totalPages: 2 });
    expect(res.body.data).toHaveLength(2);
  });

  test("400 for a search longer than 100 characters", async () => {
    const res = await list(nada, `?q=${"a".repeat(101)}`);

    expect(res.status).toBe(400);
    expect(res.body.error.details.fieldErrors.q).toBeDefined();
  });
});
