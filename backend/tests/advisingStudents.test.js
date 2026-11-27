const jwt = require("jsonwebtoken");
const request = require("supertest");

jest.mock("../src/models", () => ({
  ExtraHoursRequest: { find: jest.fn() },
  MandatoryRemovalRequest: { find: jest.fn() },
  SlotChangeRequest: { find: jest.fn() },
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
const removedRef = { _id: removed._id, fullName: "Removed Advisor" };

const advising = (id, fullName, studentId, major, advisingReason, advisorHistory, extra = {}) => ({
  _id: id,
  fullName,
  isActive: true,
  email: `${id}@student.guc.edu.eg`,
  passwordHash: "secret-hash",
  studentProfile: { studentId, studentType: "ADVISING", major, advisingReason, gpa: 3.2, advisorHistory },
  ...extra,
});

const STUDENTS = [
  advising("s-youssef", "Youssef Ali", "55-4321", "CS", "PROBATION", [{ advisor: nadaRef, endedAt: null }]),
  advising("s-tamer", "Tamer Wael", "56-30222", "CS", "FAILED_COURSES", [{ advisor: nadaRef, endedAt: null }]),
  advising("s-farida", "Farida Samir", "59-30111", "DMET", "TRANSFER", [{ advisor: omarRef, endedAt: null }]),
  advising("s-laila", "Laila Mahmoud", "61-23456", "DMET", "FAILED_COURSES", []),
  // Was Nada's, now Omar's: an ENDED assignment must not count as "mine".
  advising("s-hassan", "Hassan Ibrahim", "55-30444", "CS", "UNDECLARED_MAJOR", [
    { advisor: nadaRef, endedAt: new Date("2026-09-15") },
    { advisor: omarRef, endedAt: null },
  ]),
  advising("s-malak", "Malak Nabil", "60-30555", "DMET", "PROBATION", [], { isActive: false }),
  // Assigned to an advisor who has since been removed from the advising system.
  advising("s-rami", "Rami Adel", "57-77777", "CS", "UNATTENDED_COURSES", [{ advisor: removedRef, endedAt: null }]),
];

// `staleBlockingStep` imitates the old stored field: it must be ignored.
const schedule = (student, term, workflowStatus, staleBlockingStep, statusUpdatedAt) => ({
  _id: `sch-${student}-${term}`,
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
let advisorUsers;

beforeEach(() => {
  currentTerm = CURRENT;
  students = STUDENTS;
  advisorUsers = [nada, omar, removed];
  schedules = [
    schedule("s-youssef", "t-current", "PROCESSED", null, "2026-10-05T09:00:00Z"),
    schedule("s-tamer", "t-current", "READY_FOR_STUDENT_REVIEW", "Waiting for the student to review the schedule", "2026-10-06T09:00:00Z"),
    schedule("s-farida", "t-current", "PROCESSED", null, "2026-10-02T09:00:00Z"),
    schedule("s-laila", "t-current", "DRAFT", "Advisor to finish the draft", "2026-10-07T09:00:00Z"),
    schedule("s-rami", "t-current", "PROCESSED", null, "2026-10-04T09:00:00Z"),
    // Hassan only has a schedule in an OLD term; Malak has none at all.
    schedule("s-hassan", "t-old", "PROCESSED", "old step", "2026-03-01T09:00:00Z"),
  ];

  jest.isolateModules(() => {
    models = require("../src/models");
    app = require("../src/app");
  });

  const logins = [nada, omar, removed, mona, karim, saraLogin];
  models.ExtraHoursRequest.find.mockReturnValue(query([]));
  models.MandatoryRemovalRequest.find.mockReturnValue(query([]));
  models.SlotChangeRequest.find.mockReturnValue(query([]));
  models.User.findById.mockImplementation((id) =>
    query(logins.find((u) => u._id === String(id)) ?? null),
  );
  // The list asks for advising students and, separately, for the advisor dropdown.
  models.User.find.mockImplementation((filter) =>
    query(filter.role === "ADVISOR" ? advisorUsers : students),
  );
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
const sorted = (res) => names(res).sort();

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

describe("GET /api/advising-students: one list, no filters", () => {
  test("shows every advising student, mine first, then newest update", async () => {
    const res = await list(nada);

    expect(res.status).toBe(200);
    expect(names(res)).toEqual([
      "Tamer Wael", // mine, Oct 6
      "Youssef Ali", // mine, Oct 5
      "Laila Mahmoud", // Oct 7
      "Rami Adel", // Oct 4
      "Farida Samir", // Oct 2
      "Hassan Ibrahim", // no current-term schedule
      "Malak Nabil", // no schedule
    ]);
    expect(res.body.meta).toMatchObject({
      page: 1,
      limit: 10,
      total: 7,
      totalPages: 1,
      activeFilterCount: 0,
      counts: { all: 7, mine: 2 },
      term: { academicYear: "2026-2027", season: "WINTER" },
    });
  });

  test("full row shape: ID, name, email, major, reason, advisor, status, blocking step, pending requests, last update", async () => {
    const res = await list(nada);

    expect(res.body.data[0]).toEqual({
      id: "s-tamer",
      studentId: "56-30222",
      fullName: "Tamer Wael",
      email: "s-tamer@student.guc.edu.eg",
      major: "CS",
      advisingReason: "FAILED_COURSES",
      isActive: true,
      isMine: true,
      assignedAdvisor: { id: nada._id, fullName: "Nada Fawzy" },
      workflowStatus: "READY_FOR_STUDENT_REVIEW",
      blockingStep: { by: "STUDENT", text: "Waiting for the student to review the schedule" },
      pendingRequestTypes: [],
      lastUpdatedAt: "2026-10-06T09:00:00.000Z",
    });
  });

  test("an ENDED past assignment does not count as mine", async () => {
    const res = await list(nada);
    const hassan = res.body.data.find((s) => s.fullName === "Hassan Ibrahim");

    expect(hassan.isMine).toBe(false);
    expect(hassan.assignedAdvisor).toEqual({ id: omar._id, fullName: "Omar Sherif" });
  });

  test("an old ?scope= parameter is ignored, not an error", async () => {
    const res = await list(nada, "?scope=others");

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(7);
  });
});

describe("GET /api/advising-students: filter options come from the database and enums", () => {
  test("advisors: everyone with the advisor role, 'me' flagged, removed advisors flagged", async () => {
    const res = await list(nada);

    expect(res.body.meta.options.advisors).toEqual([
      { id: nada._id, fullName: "Nada Fawzy", isMe: true, isRemoved: false },
      { id: omar._id, fullName: "Omar Sherif", isMe: false, isRemoved: false },
      { id: removed._id, fullName: "Removed Advisor", isMe: false, isRemoved: true },
    ]);
  });

  test("a newly added advisor shows up without any code change", async () => {
    advisorUsers = [...advisorUsers, staff("64b0000000000000000000a9", "ADVISOR", "Zeina Fouad", "ACTIVE")];

    const res = await list(nada);

    expect(res.body.meta.options.advisors.map((a) => a.fullName)).toContain("Zeina Fouad");
  });

  test("majors, advising reasons and schedule statuses come from the enums", async () => {
    const { options } = (await list(nada)).body.meta;

    expect(options.majors).toEqual(["CS", "DMET"]);
    expect(options.advisingReasons).toEqual(["PROBATION", "FAILED_COURSES", "UNATTENDED_COURSES", "UNDECLARED_MAJOR", "TRANSFER"]);
    expect(options.scheduleStatuses).toEqual(expect.arrayContaining(["NOT_STARTED", "DRAFT", "PROCESSED", "REOPENED"]));
    expect(options.scheduleStatuses).toHaveLength(10);
  });

  test("extra-hours is available as a pending request filter", async () => {
    expect((await list(nada)).body.meta.options.pendingRequestTypes).toContain("EXTRA_HOURS");
  });
});

describe("GET /api/advising-students: filters", () => {
  test("advisor=me: only my students", async () => {
    const res = await list(nada, "?advisor=me");

    expect(names(res)).toEqual(["Tamer Wael", "Youssef Ali"]);
    expect(res.body.meta.filters.advisor).toEqual(["me"]);
  });

  test("'me' is whoever is logged in", async () => {
    const res = await list(omar, "?advisor=me");

    expect(sorted(res)).toEqual(["Farida Samir", "Hassan Ibrahim"]);
  });

  test("advisor=<another advisor's id>", async () => {
    const res = await list(nada, `?advisor=${omar._id}`);

    expect(sorted(res)).toEqual(["Farida Samir", "Hassan Ibrahim"]);
  });

  test("advisor=<a removed advisor's id> still finds their students", async () => {
    const res = await list(nada, `?advisor=${removed._id}`);

    expect(names(res)).toEqual(["Rami Adel"]);
  });

  test("advisor=unassigned", async () => {
    const res = await list(nada, "?advisor=unassigned");

    expect(sorted(res)).toEqual(["Laila Mahmoud", "Malak Nabil"]);
  });

  test("major", async () => {
    expect(sorted(await list(nada, "?major=DMET"))).toEqual(["Farida Samir", "Laila Mahmoud", "Malak Nabil"]);
    expect(sorted(await list(nada, "?major=CS"))).toHaveLength(4);
  });

  test("advising reason", async () => {
    expect(sorted(await list(nada, "?advisingReason=FAILED_COURSES"))).toEqual(["Laila Mahmoud", "Tamer Wael"]);
    expect(sorted(await list(nada, "?advisingReason=PROBATION"))).toEqual(["Malak Nabil", "Youssef Ali"]);
  });

  test("schedule status", async () => {
    expect(sorted(await list(nada, "?scheduleStatus=PROCESSED"))).toEqual(["Farida Samir", "Rami Adel", "Youssef Ali"]);
    expect(names(await list(nada, "?scheduleStatus=DRAFT"))).toEqual(["Laila Mahmoud"]);
  });

  test("schedule status NOT_STARTED also finds students with no schedule document (or only an old term's)", async () => {
    const res = await list(nada, "?scheduleStatus=NOT_STARTED");

    expect(sorted(res)).toEqual(["Hassan Ibrahim", "Malak Nabil"]);
    expect(res.body.data.every((s) => s.workflowStatus === "NOT_STARTED")).toBe(true);
  });

  test("filters combine with AND", async () => {
    expect(names(await list(nada, "?major=CS&advisingReason=FAILED_COURSES"))).toEqual(["Tamer Wael"]);
    expect(names(await list(nada, "?advisor=me&scheduleStatus=PROCESSED&major=CS"))).toEqual(["Youssef Ali"]);
    expect((await list(nada, "?advisor=me&major=DMET")).body.data).toEqual([]);
  });

  test("filters combine with the search", async () => {
    const res = await list(nada, "?major=DMET&q=nabil");

    expect(names(res)).toEqual(["Malak Nabil"]);
    expect(res.body.meta.activeFilterCount).toBe(2);
  });

  test("activeFilterCount counts each set filter, plus the search", async () => {
    expect((await list(nada, "?major=CS")).body.meta.activeFilterCount).toBe(1);
    expect((await list(nada, "?major=CS&advisor=me&q=ali")).body.meta.activeFilterCount).toBe(3);
    expect((await list(nada, "?major=&advisor=")).body.meta.activeFilterCount).toBe(0);
  });

  test("an empty result is page 1 of 1, and counts still show the totals", async () => {
    const res = await list(nada, "?major=DMET&advisingReason=UNDECLARED_MAJOR");

    expect(res.body.data).toEqual([]);
    expect(res.body.meta).toMatchObject({ total: 0, page: 1, totalPages: 1, counts: { all: 7, mine: 2 } });
  });

  test("pagination stays correct with filters", async () => {
    students = Array.from({ length: 12 }, (_, i) =>
      advising(`s-x${String(i).padStart(2, "0")}`, `Student ${String(i).padStart(2, "0")}`, `60-500${String(i).padStart(2, "0")}`, i < 8 ? "CS" : "DMET", "TRANSFER", []),
    );

    const first = await list(nada, "?major=CS");
    const second = await list(nada, "?major=CS&page=2");
    const all = await list(nada, "?page=2");

    expect(first.body.data).toHaveLength(8);
    expect(first.body.meta).toMatchObject({ total: 8, totalPages: 1 });
    expect(second.body.meta.page).toBe(1);
    expect(all.body.data).toHaveLength(2);
    expect(all.body.meta).toMatchObject({ total: 12, totalPages: 2 });
  });
});

describe("GET /api/advising-students: validation", () => {
  test.each([
    ["advisor", "?advisor=somebody"],
    ["major", "?major=MECH"],
    ["advisingReason", "?advisingReason=BORED"],
    ["scheduleStatus", "?scheduleStatus=DONE"],
    ["pendingRequestType", "?pendingRequestType=UNKNOWN_REQUEST"],
    ["page", "?page=0"],
    ["limit", "?limit=1000"],
  ])("400 with a field error for a bad %s", async (field, qs) => {
    const res = await list(nada, qs);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
    expect(res.body.error.details.fieldErrors[field]).toBeDefined();
  });

  test("a repeated filter means any of its values", async () => {
    const res = await list(nada, "?major=CS&major=DMET");

    expect(res.status).toBe(200);
    expect(res.body.meta.filters.major).toEqual(["CS", "DMET"]);
  });

  test("a bad value among several is a 400", async () => {
    const res = await list(nada, "?major=CS&major=LAW");

    expect(res.status).toBe(400);
    expect(res.body.error.details.fieldErrors.major).toBeDefined();
  });

  test("a repeated single-value parameter is a 400, not a crash", async () => {
    const res = await list(nada, "?q=tamer&q=youssef");

    expect(res.status).toBe(400);
    expect(res.body.error.details.fieldErrors.q).toBeDefined();
  });

  test("pendingRequestType rejects unknown types", async () => {
    const res = await list(nada, "?pendingRequestType=ANYTHING");

    expect(res.body.error.details.fieldErrors.pendingRequestType[0]).toMatch(/EXTRA_HOURS/i);
  });
});

describe("GET /api/advising-students: schedules and blocking step", () => {
  test("no schedule this term: NOT_STARTED, derived blocking step, no update time", async () => {
    const res = await list(nada, "?advisor=unassigned");
    const malak = res.body.data.find((s) => s.fullName === "Malak Nabil");

    expect(malak).toMatchObject({
      workflowStatus: "NOT_STARTED",
      blockingStep: { by: "COORDINATOR", text: "Waiting for an advisor to be assigned" },
      lastUpdatedAt: null,
    });
  });

  test("the blocking step is derived from the status, never read from the database", async () => {
    const res = await list(nada);

    expect(JSON.stringify(res.body)).not.toContain("Advisor to finish the draft");
    expect(JSON.stringify(res.body)).not.toContain("old step");
  });

  test("a schedule from an OLD term is never used", async () => {
    await list(nada);

    expect(models.Schedule.find.mock.calls[0][0].term).toBe("t-current");
  });

  test("with no current term every student is NOT_STARTED and schedules aren't queried", async () => {
    currentTerm = null;

    const res = await list(nada);

    expect(res.body.meta.term).toBeNull();
    expect(res.body.data.every((s) => s.workflowStatus === "NOT_STARTED")).toBe(true);
    expect(models.Schedule.find).not.toHaveBeenCalled();
  });

  test("batched: one advising-student query, one advisor query, one schedule query", async () => {
    await list(nada);

    expect(models.User.find).toHaveBeenCalledTimes(2);
    expect(models.User.find).toHaveBeenCalledWith({ role: "STUDENT", "studentProfile.studentType": "ADVISING" });
    expect(models.User.find).toHaveBeenCalledWith({ role: "ADVISOR" });
    expect(models.Schedule.find).toHaveBeenCalledTimes(1);
  });

  test("never returns GPA, password hashes, OTP data or raw advisor history", async () => {
    const raw = JSON.stringify((await list(nada)).body);

    for (const leak of ["gpa", "passwordHash", "secret-hash", "otp", "advisorHistory"]) {
      expect(raw).not.toContain(leak);
    }
  });
});

describe("GET /api/advising-students: search (Req 37)", () => {
  test.each([
    ["full student ID", "55-30444", ["Hassan Ibrahim"]],
    ["part of an ID", "30444", ["Hassan Ibrahim"]],
    ["ID without the dash", "5530444", ["Hassan Ibrahim"]],
    ["part of an email", "s-malak", ["Malak Nabil"]],
    ["name, any case", "fARIDA", ["Farida Samir"]],
    ["name words in any order", "ibrahim hassan", ["Hassan Ibrahim"]],
  ])("finds by %s, across ALL advising students", async (_label, q, expected) => {
    const res = await list(nada, `?q=${encodeURIComponent(q)}`);

    expect(sorted(res)).toEqual(expected);
    expect(res.body.meta.search).toBe(q);
  });

  test("blank search shows everyone; special characters are plain text", async () => {
    expect((await list(nada, "?q=%20%20")).body.data).toHaveLength(7);
    expect((await list(nada, `?q=${encodeURIComponent("(.*")}`)).body.data).toEqual([]);
  });

  test("400 for a search longer than 100 characters", async () => {
    const res = await list(nada, `?q=${"a".repeat(101)}`);

    expect(res.status).toBe(400);
    expect(res.body.error.details.fieldErrors.q).toBeDefined();
  });
});

describe("GET /api/advising-students/:studentId (Req 39)", () => {
  const MINE_ID = "64b0000000000000000000e1";
  const OTHERS_ID = "64b0000000000000000000e2";
  const UNASSIGNED_ID = "64b0000000000000000000e3";
  const NORMAL_ID = "64b0000000000000000000e4";

  const advisorWithEmail = (ref, email) => ({ ...ref, email });
  const profile = (extra) => ({
    studentId: "55-4321",
    studentType: "ADVISING",
    major: "CS",
    currentSemester: 5,
    gpa: 2.1,
    completedCreditHours: 84,
    academicStanding: "PROBATION",
    advisingReason: "PROBATION",
    advisorHistory: [],
    ...extra,
  });

  let detailStudents;
  let scheduleByStudent;

  beforeEach(() => {
    detailStudents = [
      {
        _id: MINE_ID,
        fullName: "Youssef Ali",
        email: "youssef@student.guc.edu.eg",
        isActive: true,
        studentProfile: profile({
          advisorHistory: [
            { advisor: advisorWithEmail(nadaRef, "nada@guc.edu.eg"), endedAt: null },
          ],
        }),
      },
      {
        _id: OTHERS_ID,
        fullName: "Farida Samir",
        email: "farida@student.guc.edu.eg",
        isActive: true,
        studentProfile: profile({
          studentId: "59-30111",
          advisorHistory: [
            // Nada's earlier, ENDED assignment must not make the student hers.
            { advisor: advisorWithEmail(nadaRef, "nada@guc.edu.eg"), endedAt: new Date("2026-09-01") },
            { advisor: advisorWithEmail(omarRef, "omar@guc.edu.eg"), endedAt: null },
          ],
        }),
      },
      {
        _id: UNASSIGNED_ID,
        fullName: "Laila Mahmoud",
        email: "laila@student.guc.edu.eg",
        isActive: true,
        studentProfile: profile({ studentId: "61-23456", gpa: undefined }),
      },
      {
        _id: NORMAL_ID,
        fullName: "Sara Ahmed",
        email: "sara@student.guc.edu.eg",
        isActive: true,
        studentProfile: profile({ studentType: "NORMAL" }),
      },
    ];
    scheduleByStudent = {
      [MINE_ID]: {
        student: MINE_ID,
        scheduleType: "ADVISING",
        workflowStatus: "READY_FOR_STUDENT_REVIEW",
        statusUpdatedAt: new Date("2026-10-06T09:00:00Z"),
      },
    };

    // findAdvisingStudent only matches ADVISING students, like the real query.
    models.User.findOne.mockImplementation((filter) =>
      query(
        detailStudents.find(
          (s) =>
            s._id === String(filter._id) &&
            s.studentProfile.studentType === filter["studentProfile.studentType"],
        ) ?? null,
      ),
    );
    models.Schedule.findOne.mockImplementation((filter) =>
      query(
        filter.term === CURRENT._id ? (scheduleByStudent[String(filter.student)] ?? null) : null,
      ),
    );
  });

  const detail = (user, id) =>
    request(app)
      .get(`/api/advising-students/${id}`)
      .set("Authorization", `Bearer ${tokenFor(user)}`);

  test("401 without a token", async () => {
    expect((await request(app).get(`/api/advising-students/${MINE_ID}`)).status).toBe(401);
  });

  test.each([
    ["a student", saraLogin],
    ["a coordinator", mona],
    ["an administrator", karim],
  ])("403 for %s", async (_label, user) => {
    expect((await detail(user, MINE_ID)).status).toBe(403);
  });

  test("403 ADVISOR_NOT_ACTIVE for an advisor removed from the advising system", async () => {
    const res = await detail(removed, MINE_ID);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe("ADVISOR_NOT_ACTIVE");
  });

  test("an advisor opens their own student: profile, advising info, status and derived blocking step", async () => {
    const res = await detail(nada, MINE_ID);

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({
      id: MINE_ID,
      studentId: "55-4321",
      fullName: "Youssef Ali",
      email: "youssef@student.guc.edu.eg",
      isActive: true,
      major: "CS",
      currentSemester: 5,
      gpa: 2.1,
      completedCreditHours: 84,
      academicStanding: "PROBATION",
      advisingReason: "PROBATION",
      isMine: true,
      assignedAdvisor: { id: nada._id, fullName: "Nada Fawzy", email: "nada@guc.edu.eg" },
      workflowStatus: "READY_FOR_STUDENT_REVIEW",
      blockingStep: { by: "STUDENT", text: "Waiting for the student to review the schedule" },
      lastUpdatedAt: "2026-10-06T09:00:00.000Z",
      term: { academicYear: "2026-2027", season: "WINTER" },
    });
  });

  test("ANY advisor may open another advisor's student (view only, isMine false)", async () => {
    const res = await detail(nada, OTHERS_ID);

    expect(res.status).toBe(200);
    expect(res.body.data.fullName).toBe("Farida Samir");
    expect(res.body.data.isMine).toBe(false);
    expect(res.body.data.assignedAdvisor.fullName).toBe("Omar Sherif");
  });

  test("an unassigned student opens too: no advisor, NOT_STARTED, no update time, no GPA", async () => {
    const res = await detail(nada, UNASSIGNED_ID);

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      isMine: false,
      assignedAdvisor: null,
      workflowStatus: "NOT_STARTED",
      lastUpdatedAt: null,
      gpa: null,
      blockingStep: { by: "COORDINATOR", text: "Waiting for an advisor to be assigned" },
    });
  });

  test("with no current term the student still opens, with no schedule", async () => {
    currentTerm = null;
    const res = await detail(nada, MINE_ID);

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ workflowStatus: "NOT_STARTED", term: null });
    expect(models.Schedule.findOne).not.toHaveBeenCalled();
  });

  test("404 for a NORMAL student and for an unknown id", async () => {
    expect((await detail(nada, NORMAL_ID)).status).toBe(404);
    expect((await detail(nada, "64b0000000000000000000ff")).status).toBe(404);
  });

  test("400 for a malformed id", async () => {
    const res = await detail(nada, "not-an-id");

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("INVALID_STUDENT_ID");
  });

  test("never returns password hashes or the raw advisor history", async () => {
    const text = JSON.stringify((await detail(nada, MINE_ID)).body);

    expect(text).not.toContain("secret-hash");
    expect(text).not.toContain("advisorHistory");
  });
});
