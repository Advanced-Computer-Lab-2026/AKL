const jwt = require("jsonwebtoken");
const request = require("supertest");

jest.mock("../src/models", () => {
  const actual = jest.requireActual("../src/models");
  return { ...actual, User: { findOne: jest.fn(), findById: jest.fn() } };
});
jest.mock("../src/services/slotChange.service", () => ({
  list: jest.fn().mockResolvedValue({ data: [], meta: { page: 1, limit: 20, total: 0 } }),
  detail: jest.fn().mockResolvedValue({ id: "r1", status: "PENDING" }),
  decide: jest.fn().mockResolvedValue({ id: "r1", status: "APPROVED" }),
  countPendingForSchedule: jest.fn(),
}));

const { listQuerySchema, decisionSchema } = require("../src/validators/slotChange.validator");
const { approvalBlock, replacementProblem, locateCurrentSlot } = require("../src/services/slotChangeComparison.service");

const ID = "64b0000000000000000000e1";
const OTHER_ID = "64b0000000000000000000e2";

describe("list query (Reqs 44, 45)", () => {
  test("defaults page and limit, and treats empty filters as no filter", () => {
    const parsed = listQuerySchema.parse({ q: "", status: "", advisor: "", course: "", from: "", to: "" });
    expect(parsed).toEqual({ page: 1, limit: 20 });
  });

  test("accepts every filter at once, with a day or a full moment as the date bound", () => {
    const parsed = listQuerySchema.parse({
      q: " 64-12345 ",
      status: "APPROVED",
      advisor: ID,
      course: OTHER_ID,
      from: "2026-11-01",
      to: "2026-11-18T21:59:59.999Z",
      page: "2",
      limit: "5",
    });
    expect(parsed).toMatchObject({ q: "64-12345", status: ["APPROVED"], advisor: [ID], course: [OTHER_ID], page: 2, limit: 5 });
  });

  test("a filter takes several values, comma-separated or repeated", () => {
    expect(listQuerySchema.parse({ status: "APPROVED,REJECTED", course: [ID, OTHER_ID] })).toMatchObject({
      status: ["APPROVED", "REJECTED"],
      course: [ID, OTHER_ID],
    });
    expect(listQuerySchema.safeParse({ status: "APPROVED,MAYBE" }).success).toBe(false);
  });

  test.each([
    ["an unknown status", { status: "MAYBE" }],
    ["a malformed advisor id", { advisor: "nope" }],
    ["a malformed course id", { course: "nope" }],
    ["a bad date", { from: "yesterday" }],
    ["a limit over 100", { limit: "101" }],
    ["page zero", { page: "0" }],
    ["a search over 100 characters", { q: "x".repeat(101) }],
  ])("rejects %s", (_label, query) => {
    expect(listQuerySchema.safeParse(query).success).toBe(false);
  });
});

describe("decision body (Req 48)", () => {
  test("approval needs a replacement slot; the note is optional and trimmed", () => {
    expect(decisionSchema.safeParse({ decision: "APPROVED" }).success).toBe(false);
    const parsed = decisionSchema.parse({ decision: "APPROVED", replacementSlotId: ID, note: "  fine  " });
    expect(parsed).toEqual({ decision: "APPROVED", replacementSlotId: ID, note: "fine" });
  });

  test("a rejection has no replacement slot, and needs no note", () => {
    expect(decisionSchema.parse({ decision: "REJECTED" })).toEqual({ decision: "REJECTED" });
    expect(decisionSchema.safeParse({ decision: "REJECTED", replacementSlotId: ID }).success).toBe(false);
  });

  test.each([
    ["an unknown decision", { decision: "MAYBE" }],
    ["withdrawing (that is the student's action)", { decision: "WITHDRAWN" }],
    ["a malformed slot id", { decision: "APPROVED", replacementSlotId: "nope" }],
    ["a note over 1000 characters", { decision: "REJECTED", note: "x".repeat(1001) }],
    ["an unknown field", { decision: "REJECTED", status: "APPROVED" }],
  ])("rejects %s", (_label, body) => {
    expect(decisionSchema.safeParse(body).success).toBe(false);
  });
});

const slot = (id, day, startTime, endTime, extra = {}) => ({
  _id: id,
  type: "LECTURE",
  groupNumber: 2,
  day,
  startTime,
  endTime,
  maxCapacity: 30,
  assignedCount: 10,
  ...extra,
});

describe("replacementProblem: what a candidate slot is checked for", () => {
  const entry = { offering: "o1", lectureSlot: "cur", lectureSlot2: "held" };
  const others = [{ slot: slot("b1", "SUNDAY", "08:30", "10:00"), courseCode: "CSEN 502" }];
  const check = (candidate) => replacementProblem(candidate, "cur", entry, others);

  test("a free, clash-free group is fine", () => {
    expect(check(slot("n1", "MONDAY", "08:15", "09:45"))).toBeNull();
  });

  test("the slot the student already has is refused", () => {
    expect(check(slot("cur", "SATURDAY", "08:15", "09:45"))).toMatchObject({ code: "SAME_SLOT" });
  });

  test("so is another slot the course already uses (a second lecture slot)", () => {
    expect(check(slot("held", "TUESDAY", "08:15", "09:45"))).toMatchObject({ code: "ALREADY_HELD" });
  });

  test("a full group is refused, with the seats counted", () => {
    expect(check(slot("n2", "MONDAY", "08:15", "09:45", { maxCapacity: 5, assignedCount: 5 }))).toMatchObject({
      code: "SLOT_FULL",
    });
    expect(check(slot("n3", "MONDAY", "08:15", "09:45", { maxCapacity: 5, assignedCount: 4 }))).toBeNull();
  });

  test("an overlap names the course it clashes with; touching ends do not clash", () => {
    const clash = check(slot("n4", "SUNDAY", "08:15", "09:45"));
    expect(clash).toMatchObject({ code: "SLOT_CLASH" });
    expect(clash.message).toContain("CSEN 502");
    expect(clash.clashes).toEqual([expect.objectContaining({ courseCode: "CSEN 502", day: "SUNDAY" })]);
    expect(check(slot("n5", "SUNDAY", "10:00", "11:30"))).toBeNull();
    expect(check(slot("n6", "MONDAY", "08:30", "10:00"))).toBeNull();
  });

  test("every clash is listed, not just the first", () => {
    const twoOthers = [
      ...others,
      { slot: slot("b2", "SUNDAY", "09:30", "11:00"), courseCode: "MATH 501" },
    ];
    const problem = replacementProblem(slot("n7", "SUNDAY", "09:00", "10:15"), "cur", entry, twoOthers);
    expect(problem.clashes.map((c) => c.courseCode)).toEqual(["CSEN 502", "MATH 501"]);
  });
});

describe("approvalBlock: when a slot can no longer be moved", () => {
  const request = { offering: "o1", currentSlot: "cur" };
  const schedule = (status, entries = [{ offering: "o1", lectureSlot: "cur" }]) => ({
    scheduleType: "ADVISING",
    workflowStatus: status,
    entries,
  });
  const block = (s) => approvalBlock(s, locateCurrentSlot(s, request));

  test("open while the schedule is ready for review and still holds the slot", () => {
    expect(block(schedule("READY_FOR_STUDENT_REVIEW"))).toBeNull();
  });

  test.each([
    ["processed", "PROCESSED", "SLOT_CHANGE_CLOSED"],
    ["back in draft", "DRAFT", "SLOT_CHANGE_CLOSED"],
    ["reopened", "REOPENED", "SLOT_CHANGE_CLOSED"],
  ])("closed when the schedule is %s", (_label, status, code) => {
    expect(block(schedule(status))).toMatchObject({ code });
  });

  test("closed when the schedule no longer holds the slot, or no longer exists", () => {
    expect(block(schedule("READY_FOR_STUDENT_REVIEW", [{ offering: "o1", lectureSlot: "other" }]))).toMatchObject({
      code: "SLOT_NOT_IN_SCHEDULE",
    });
    expect(approvalBlock(null, {})).toMatchObject({ code: "SCHEDULE_NOT_FOUND" });
  });

  test("the entry and the field holding the slot are found, including a second slot of a type", () => {
    const s = schedule("READY_FOR_STUDENT_REVIEW", [{ offering: "o1", lectureSlot: "a", lectureSlot2: "cur" }]);
    expect(locateCurrentSlot(s, request).field).toBe("lectureSlot2");
  });
});

describe("routes", () => {
  const user = (id, role) => ({ _id: id, fullName: "Staff", email: `${id}@guc.edu.eg`, role, isActive: true });
  const advisor = { ...user("64b0000000000000000000a1", "ADVISOR"), advisorProfile: { advisingStatus: "ACTIVE" } };
  const coordinator = user("64b0000000000000000000c1", "COORDINATOR");
  const admin = user("64b0000000000000000000d1", "ADMINISTRATOR");
  const student = { ...user("64b0000000000000000000b1", "STUDENT"), email: "s@student.guc.edu.eg" };

  const query = (result) => {
    const q = { select: () => q, populate: () => q, lean: () => Promise.resolve(result), then: (ok, no) => Promise.resolve(result).then(ok, no) };
    return q;
  };

  let app;
  beforeEach(() => {
    jest.isolateModules(() => {
      const models = require("../src/models");
      app = require("../src/app");
      const users = [advisor, coordinator, admin, student];
      models.User.findById.mockImplementation((id) => query(users.find((u) => u._id === String(id)) ?? null));
    });
  });

  const as = (who, method, path) =>
    request(app)[method](path).set("Authorization", `Bearer ${jwt.sign({ sub: who._id, role: who.role }, process.env.JWT_SECRET)}`);

  test.each([
    ["an advisor", advisor, 200],
    ["a coordinator", coordinator, 200],
    ["an administrator", admin, 403],
    ["a student", student, 403],
  ])("%s listing requests gets %i", async (_label, who, status) => {
    expect((await as(who, "get", "/api/slot-change-requests")).status).toBe(status);
  });

  test("no token is a 401", async () => {
    expect((await request(app).get("/api/slot-change-requests")).status).toBe(401);
  });

  test("a bad query is a 400 with field errors", async () => {
    const res = await as(coordinator, "get", "/api/slot-change-requests?status=MAYBE");
    expect(res.status).toBe(400);
    expect(res.body.error.details.fieldErrors.status).toBeDefined();
  });

  test("deciding: staff may, others may not, and the body is validated", async () => {
    const path = `/api/slot-change-requests/${ID}/decision`;
    const approve = { decision: "APPROVED", replacementSlotId: OTHER_ID };
    expect((await as(advisor, "post", path).send(approve)).status).toBe(200);
    expect((await as(coordinator, "post", path).send({ decision: "REJECTED" })).status).toBe(200);
    expect((await as(admin, "post", path).send(approve)).status).toBe(403);
    expect((await as(student, "post", path).send(approve)).status).toBe(403);
    expect((await as(advisor, "post", path).send({ decision: "APPROVED" })).status).toBe(400);
    expect((await as(advisor, "post", path).send({ decision: "WITHDRAWN" })).status).toBe(400);
  });

  test("opening a request is for staff only", async () => {
    expect((await as(advisor, "get", `/api/slot-change-requests/${ID}`)).status).toBe(200);
    expect((await as(student, "get", `/api/slot-change-requests/${ID}`)).status).toBe(403);
  });
});
