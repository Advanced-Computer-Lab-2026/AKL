const jwt = require("jsonwebtoken");
const request = require("supertest");

jest.mock("../src/models", () => ({
  User: { findById: jest.fn() },
  AcademicTerm: { findOne: jest.fn() },
  Schedule: { findOne: jest.fn() },
  ScheduleTemplate: { findById: jest.fn(), find: jest.fn() },
  GroupSchedule: { find: jest.fn() },
  SlotGroup: { find: jest.fn() },
  Course: { find: jest.fn() },
  ActivityLog: { create: jest.fn() },
}));

/** Chainable stand-in for a Mongoose query that resolves to `result`. */
const query = (result) => {
  const q = {
    select: () => q,
    sort: () => q,
    lean: () => q,
    then: (resolve, reject) => Promise.resolve(result).then(resolve, reject),
  };
  return q;
};

const student = (id, studentType) => ({
  _id: id,
  role: "STUDENT",
  isActive: true,
  fullName: `Student ${id}`,
  studentProfile: { studentType, major: "CS", currentSemester: 5 },
});
const users = {
  normal: student("a1", "NORMAL"),
  advising: student("a2", "ADVISING"),
  advisor: { _id: "b1", role: "ADVISOR", isActive: true },
  coordinator: { _id: "b2", role: "COORDINATOR", isActive: true },
  administrator: { _id: "b3", role: "ADMINISTRATOR", isActive: true },
};
const oid = (user) => "64b0000000000000000000" + user._id;
const bearer = (user) => ({
  Authorization: `Bearer ${jwt.sign({ sub: oid(user), role: user.role }, process.env.JWT_SECRET)}`,
});

const TERM = { _id: "term1", academicYear: "2026-2027", season: "WINTER" };

/** The student is in Group 2, Tutorial T1, taking c1 (lecture only) and c2 (lecture + tutorial). */
const ownSchedule = (extra = {}) => ({
  template: "tplOwn",
  groupNumber: 2,
  entries: [
    { offering: "o1", course: "c1", lectureSlot: "L1" },
    { offering: "o2", course: "c2", lectureSlot: "L2", tutorialSlot: "T1" },
  ],
  ...extra,
});

const GROUPS = [
  { _id: "g1", groupNumber: 1 },
  { _id: "g2", groupNumber: 2 },
  { _id: "g3", groupNumber: 3 },
];

const template = (id, groupSchedule, templateIdentifier) => ({
  _id: id,
  groupSchedule,
  templateIdentifier,
  entries: [
    { offering: "o1", course: "c1", lectureSlot: "L1" },
    { offering: "o2", course: "c2", lectureSlot: "L2", tutorialSlot: "T9" },
  ],
});

let app;
let models;

beforeEach(() => {
  jest.isolateModules(() => {
    models = require("../src/models");
    app = require("../src/app");
  });
  const byOid = Object.fromEntries(Object.values(users).map((u) => [oid(u), u]));
  models.User.findById.mockImplementation((id) => query(byOid[String(id)] ?? null));
  models.AcademicTerm.findOne.mockReturnValue(query(TERM));
  models.Schedule.findOne.mockReturnValue(query(ownSchedule()));
  models.ScheduleTemplate.findById.mockReturnValue(query({ _id: "tplOwn", templateIdentifier: "T1" }));
  models.GroupSchedule.find.mockReturnValue(query(GROUPS));
  // What the database would return for the filter: deliberately out of order.
  models.ScheduleTemplate.find.mockReturnValue(
    query([
      template("tA", "g3", "T1"),
      template("tB", "g1", "T10"),
      template("tC", "g1", "T2"),
      template("tD", "g2", "T2"),
    ]),
  );
  models.SlotGroup.find.mockReturnValue(
    query([
      { _id: "L1", type: "LECTURE", groupNumber: 1, day: "SUNDAY", startTime: "08:30", endTime: "10:00", room: "H1", maxCapacity: 300, assignedCount: 120 },
      { _id: "L2", type: "LECTURE", groupNumber: 1, day: "MONDAY", startTime: "10:15", endTime: "11:45", room: "H2", maxCapacity: 300, assignedCount: 99 },
      { _id: "T9", type: "TUTORIAL", groupNumber: 9, day: "TUESDAY", startTime: "12:00", endTime: "13:30", room: "C3.201", maxCapacity: 25, assignedCount: 20 },
    ]),
  );
  models.Course.find.mockReturnValue(
    query([
      { _id: "c1", code: "CSEN 501", name: "Databases", lectureHours: 2, tutorialHours: 0, labHours: 0 },
      { _id: "c2", code: "CSEN 503", name: "Theory", lectureHours: 2, tutorialHours: 2, labHours: 0 },
    ]),
  );
});

const get = (user) => {
  const req = request(app).get("/api/schedules/me/swap-options");
  return user ? req.set(bearer(user)) : req;
};

describe("GET /api/schedules/me/swap-options: access", () => {
  test("401 without a token", async () => {
    expect((await get()).status).toBe(401);
  });

  test.each([["an advisor", "advisor"], ["a coordinator", "coordinator"], ["an administrator", "administrator"]])(
    "403 FORBIDDEN for %s",
    async (_label, key) => {
      const res = await get(users[key]);
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe("FORBIDDEN");
    },
  );

  test("403 FORBIDDEN for an advising student, decided from the database, not the request", async () => {
    const res = await get(users.advising);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe("FORBIDDEN");
    expect(models.Schedule.findOne).not.toHaveBeenCalled();
  });
});

describe("GET /api/schedules/me/swap-options: missing data", () => {
  test("404 NO_ACTIVE_TERM when no term is in progress", async () => {
    models.AcademicTerm.findOne.mockReturnValue(query(null));
    const res = await get(users.normal);
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("NO_ACTIVE_TERM");
  });

  test("404 SCHEDULE_NOT_FOUND when the student has no standard schedule this term", async () => {
    models.Schedule.findOne.mockReturnValue(query(null));
    const res = await get(users.normal);
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("SCHEDULE_NOT_FOUND");
    // The student is the authenticated user (req.user), never an id from the request.
    expect(models.Schedule.findOne).toHaveBeenCalledWith({
      student: users.normal._id,
      term: "term1",
      scheduleType: "STANDARD",
    });
  });

  test("a schedule with no courses has no options, and no templates are queried", async () => {
    models.Schedule.findOne.mockReturnValue(query(ownSchedule({ entries: [] })));
    const res = await get(users.normal);
    expect(res.status).toBe(200);
    expect(res.body.data.options).toEqual([]);
    expect(models.ScheduleTemplate.find).not.toHaveBeenCalled();
  });

  test("no groups for the student's major and semester means no options", async () => {
    models.GroupSchedule.find.mockReturnValue(query([]));
    const res = await get(users.normal);
    expect(res.body.data.options).toEqual([]);
    expect(models.ScheduleTemplate.find).not.toHaveBeenCalled();
  });
});

describe("GET /api/schedules/me/swap-options: matching", () => {
  test("groups come from the student's own major and semester in the current term", async () => {
    await get(users.normal);
    expect(models.GroupSchedule.find).toHaveBeenCalledWith({ term: "term1", major: "CS", semester: 5 });
  });

  test("templates must be published, in those groups, not the student's own, with exactly the same course set", async () => {
    await get(users.normal);
    expect(models.ScheduleTemplate.find).toHaveBeenCalledWith({
      term: "term1",
      publicationStatus: "PUBLISHED",
      groupSchedule: { $in: ["g1", "g2", "g3"] },
      _id: { $ne: "tplOwn" },
      "entries.course": { $all: ["c1", "c2"] },
      $expr: { $setEquals: ["$entries.course", ["c1", "c2"]] },
    });
  });

  test("a duplicate course entry still counts as one course", async () => {
    models.Schedule.findOne.mockReturnValue(
      query(ownSchedule({ entries: [...ownSchedule().entries, { offering: "o1", course: "c1" }] })),
    );
    await get(users.normal);
    const filter = models.ScheduleTemplate.find.mock.calls[0][0];
    expect(filter["entries.course"].$all).toEqual(["c1", "c2"]);
  });

  test("a schedule with no template excludes nothing by id and has no current tutorial", async () => {
    models.Schedule.findOne.mockReturnValue(query(ownSchedule({ template: null })));
    const res = await get(users.normal);
    expect(models.ScheduleTemplate.find.mock.calls[0][0]._id).toBeUndefined();
    expect(res.body.data.current).toEqual({ templateId: null, groupNumber: 2, tutorial: null });
  });
});

describe("GET /api/schedules/me/swap-options: response", () => {
  test("states the student's current group and tutorial, and the term", async () => {
    const res = await get(users.normal);
    expect(res.status).toBe(200);
    expect(res.body.data.term).toEqual({ academicYear: "2026-2027", season: "WINTER" });
    expect(res.body.data.current).toEqual({ templateId: "tplOwn", groupNumber: 2, tutorial: "T1" });
  });

  test("options are sorted by group number, then tutorial (T2 before T10)", async () => {
    const res = await get(users.normal);
    expect(res.body.data.options.map((o) => [o.groupNumber, o.tutorial, o.templateId])).toEqual([
      [1, "T2", "tC"],
      [1, "T10", "tB"],
      [2, "T2", "tD"],
      [3, "T1", "tA"],
    ]);
  });

  test("each option has its complete weekly schedule, with null for slot types a course doesn't have", async () => {
    const res = await get(users.normal);
    const [option] = res.body.data.options;
    const databases = option.courses.find((c) => c.course.code === "CSEN 501");
    const theory = option.courses.find((c) => c.course.code === "CSEN 503");

    expect(databases.lecture).toMatchObject({ type: "LECTURE", day: "SUNDAY", startTime: "08:30", endTime: "10:00", room: "H1", groupNumber: 1 });
    expect(databases.tutorial).toBeNull();
    expect(databases.lab).toBeNull();
    expect(theory.tutorial).toMatchObject({ type: "TUTORIAL", day: "TUESDAY", room: "C3.201", groupNumber: 9 });
    expect(option.week.SUNDAY).toHaveLength(1);
    expect(option.week.TUESDAY[0]).toMatchObject({ courseCode: "CSEN 503", type: "TUTORIAL" });
    expect(option.daysOff).toEqual(["SATURDAY", "WEDNESDAY", "THURSDAY"]);
  });

  test("slots and courses are loaded once for all options, not once per option", async () => {
    await get(users.normal);
    expect(models.SlotGroup.find).toHaveBeenCalledTimes(1);
    expect(models.Course.find).toHaveBeenCalledTimes(1);
  });

  test("never exposes capacity numbers or other students' data", async () => {
    const text = JSON.stringify((await get(users.normal)).body);
    expect(text).not.toContain("maxCapacity");
    expect(text).not.toContain("assignedCount");
    expect(text).not.toContain("student");
  });

  test("no matching template gives an empty list, not an error", async () => {
    models.ScheduleTemplate.find.mockReturnValue(query([]));
    const res = await get(users.normal);
    expect(res.status).toBe(200);
    expect(res.body.data.options).toEqual([]);
  });
});
