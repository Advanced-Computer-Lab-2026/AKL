const { User, Schedule, ActivityLog, Course, CourseOffering } = require("../src/models");

jest.mock("../src/utils/term", () => ({ getCurrentTerm: jest.fn() }));
jest.mock("../src/services/scheduleEntry.service", () => ({
  findClash: jest.fn(),
  resolveEntries: jest.fn(),
}));
jest.mock("../src/services/mandatoryCourses.service", () => ({ getMandatoryCourses: jest.fn() }));
jest.mock("../src/services/eligibleCourses.service", () => ({ eligibleCourseIds: jest.fn() }));

const { getCurrentTerm } = require("../src/utils/term");
const { resolveEntries } = require("../src/services/scheduleEntry.service");
const { getMandatoryCourses } = require("../src/services/mandatoryCourses.service");
const { eligibleCourseIds } = require("../src/services/eligibleCourses.service");
const { saveDraftSchedule } = require("../src/services/schedule.service");

/** Chainable stand-in for `Model.find(...).select(...).lean()`. */
const found = (rows) => {
  const q = { select: () => q, lean: () => Promise.resolve(rows), then: (ok, no) => Promise.resolve(rows).then(ok, no) };
  return q;
};
const course = (n, hours) => ({ _id: ID(n), lectureHours: hours, tutorialHours: 0, labHours: 0 });
const resolvedEntry = (n) => ({ offering: ID(n + 10), course: ID(n) });
const mandatory = (n, code = `C${n}`) => ({ courseId: ID(n), courseCode: code });

const ID = (n) => `64b00000000000000000000${n}`;
const ACTOR = { _id: ID(1), fullName: "Advisor", email: "a@guc.edu.eg", role: "ADVISOR" };
const TERM = { _id: ID(2) };
const ENTRIES = [{ offering: ID(3), lectureSlot: ID(4) }];

const studentDoc = (overrides = {}) => ({
  _id: ID(5),
  role: "STUDENT",
  isActive: true,
  studentProfile: { studentType: "ADVISING" },
  ...overrides,
});

/** An existing schedule whose save() validates without a database. */
const existing = (workflowStatus, scheduleType = "ADVISING") => {
  const schedule = Schedule.hydrate({ _id: ID(6), student: ID(5), term: ID(2), scheduleType, workflowStatus });
  schedule.save = jest.fn().mockResolvedValue(schedule);
  return schedule;
};

beforeEach(() => {
  jest.restoreAllMocks();
  getCurrentTerm.mockResolvedValue(TERM);
  resolveEntries.mockResolvedValue(ENTRIES);
  jest.spyOn(User, "findById").mockResolvedValue(studentDoc());
  jest.spyOn(Schedule, "findOne").mockResolvedValue(null);
  jest.spyOn(Schedule.prototype, "save").mockResolvedValue();
  jest.spyOn(ActivityLog, "create").mockResolvedValue({});
  getMandatoryCourses.mockResolvedValue({ mandatoryCourses: [] });
  eligibleCourseIds.mockResolvedValue({ has: () => true });
  jest.spyOn(Course, "find").mockReturnValue(found([]));
  jest.spyOn(CourseOffering, "find").mockReturnValue(found([]));
});

describe("saveDraftSchedule", () => {
  test("rejects a non-mandatory course the student is not eligible for", async () => {
    resolveEntries.mockResolvedValue([resolvedEntry(7)]);
    eligibleCourseIds.mockResolvedValue(new Set());

    await expect(saveDraftSchedule(ACTOR, ID(5), ENTRIES)).rejects.toMatchObject({
      statusCode: 400,
      code: "COURSE_NOT_ELIGIBLE",
    });
  });

  test("a mandatory course needs no eligibility", async () => {
    resolveEntries.mockResolvedValue([resolvedEntry(7)]);
    getMandatoryCourses.mockResolvedValue({ mandatoryCourses: [mandatory(7)] });
    eligibleCourseIds.mockResolvedValue(new Set());

    await expect(saveDraftSchedule(ACTOR, ID(5), ENTRIES)).resolves.toBeDefined();
  });

  test("creates a DRAFT with no existing schedule and never reads preferences", async () => {
    const saved = await saveDraftSchedule(ACTOR, ID(5), ENTRIES);

    expect(saved.workflowStatus).toBe("DRAFT");
    expect(saved.scheduleType).toBe("ADVISING");
    expect(Schedule.prototype.save).toHaveBeenCalledTimes(1);
    expect(ActivityLog.create).toHaveBeenCalledWith(expect.objectContaining({ action: "DRAFT_SCHEDULE_SAVED" }));
  });

  test("allows an empty draft", async () => {
    resolveEntries.mockResolvedValue([]);

    const saved = await saveDraftSchedule(ACTOR, ID(5), []);

    expect(saved.workflowStatus).toBe("DRAFT");
  });

  test.each(["NOT_STARTED", "DRAFT"])("turns a %s schedule into a DRAFT", async (status) => {
    Schedule.findOne.mockResolvedValue(existing(status));

    const saved = await saveDraftSchedule(ACTOR, ID(5), ENTRIES);

    expect(saved.workflowStatus).toBe("DRAFT");
  });

  test("keeps a REOPENED schedule REOPENED", async () => {
    Schedule.findOne.mockResolvedValue(existing("REOPENED"));

    const saved = await saveDraftSchedule(ACTOR, ID(5), ENTRIES);

    expect(saved.workflowStatus).toBe("REOPENED");
  });

  test("rejects a schedule past the draft stage with 409", async () => {
    Schedule.findOne.mockResolvedValue(existing("READY_FOR_STUDENT_REVIEW"));

    await expect(saveDraftSchedule(ACTOR, ID(5), ENTRIES)).rejects.toMatchObject({
      statusCode: 409,
      code: "INVALID_WORKFLOW_STATE",
    });
  });

  test("rejects a normal student", async () => {
    User.findById.mockResolvedValue(studentDoc({ studentProfile: { studentType: "NORMAL" } }));

    await expect(saveDraftSchedule(ACTOR, ID(5), ENTRIES)).rejects.toMatchObject({
      statusCode: 400,
      code: "NOT_AN_ADVISING_STUDENT",
    });
  });

  test("rejects an unknown student with 404", async () => {
    User.findById.mockResolvedValue(null);

    await expect(saveDraftSchedule(ACTOR, ID(5), ENTRIES)).rejects.toMatchObject({ statusCode: 404 });
  });
});

describe("saveDraftSchedule: mandatory courses and credit hours", () => {
  const COORDINATOR = { ...ACTOR, role: "COORDINATOR" };

  test("rejects a draft that leaves out an offered mandatory course", async () => {
    getMandatoryCourses.mockResolvedValue({ mandatoryCourses: [mandatory(7, "CSEN 301")] });
    CourseOffering.find.mockReturnValue(found([{ course: ID(7) }]));
    resolveEntries.mockResolvedValue([resolvedEntry(8)]);

    await expect(saveDraftSchedule(ACTOR, ID(5), ENTRIES)).rejects.toMatchObject({
      statusCode: 400,
      code: "MANDATORY_COURSE_MISSING",
    });
  });

  test("does not require a mandatory course that has no offering this term", async () => {
    getMandatoryCourses.mockResolvedValue({ mandatoryCourses: [mandatory(7)] });
    resolveEntries.mockResolvedValue([resolvedEntry(8)]);
    Course.find.mockReturnValue(found([course(8, 3)]));

    const saved = await saveDraftSchedule(ACTOR, ID(5), ENTRIES);

    expect(saved.workflowStatus).toBe("DRAFT");
  });

  test("puts mandatory courses first", async () => {
    getMandatoryCourses.mockResolvedValue({ mandatoryCourses: [mandatory(7)] });
    CourseOffering.find.mockReturnValue(found([{ course: ID(7) }]));
    resolveEntries.mockResolvedValue([resolvedEntry(8), resolvedEntry(7)]);
    Course.find.mockReturnValue(found([course(7, 3), course(8, 3)]));

    const saved = await saveDraftSchedule(ACTOR, ID(5), ENTRIES);

    expect(saved.entries.map((e) => String(e.course))).toEqual([ID(7), ID(8)]);
  });

  test("rejects other courses over the 30-hour cap with 409", async () => {
    resolveEntries.mockResolvedValue([resolvedEntry(7), resolvedEntry(8)]);
    Course.find.mockReturnValue(found([course(7, 15), course(8, 16)]));

    await expect(saveDraftSchedule(ACTOR, ID(5), ENTRIES)).rejects.toMatchObject({
      statusCode: 409,
      code: "CREDIT_LIMIT_EXCEEDED",
    });
  });

  test("allows exactly 30 hours", async () => {
    resolveEntries.mockResolvedValue([resolvedEntry(7), resolvedEntry(8)]);
    Course.find.mockReturnValue(found([course(7, 15), course(8, 15)]));

    await expect(saveDraftSchedule(ACTOR, ID(5), ENTRIES)).resolves.toBeDefined();
  });

  test("mandatory courses filling the cap leave no room for others", async () => {
    getMandatoryCourses.mockResolvedValue({ mandatoryCourses: [mandatory(7)] });
    CourseOffering.find.mockReturnValue(found([{ course: ID(7) }]));
    resolveEntries.mockResolvedValue([resolvedEntry(7), resolvedEntry(8)]);
    Course.find.mockReturnValue(found([course(7, 30), course(8, 3)]));

    await expect(saveDraftSchedule(ACTOR, ID(5), ENTRIES)).rejects.toMatchObject({ code: "CREDIT_LIMIT_EXCEEDED" });
  });

  test("a mandatory-only draft is allowed even above the cap", async () => {
    getMandatoryCourses.mockResolvedValue({ mandatoryCourses: [mandatory(7)] });
    CourseOffering.find.mockReturnValue(found([{ course: ID(7) }]));
    resolveEntries.mockResolvedValue([resolvedEntry(7)]);
    Course.find.mockReturnValue(found([course(7, 33)]));

    await expect(saveDraftSchedule(ACTOR, ID(5), ENTRIES)).resolves.toBeDefined();
  });

  test("a coordinator's approved extra hours raise the cap and are stored", async () => {
    resolveEntries.mockResolvedValue([resolvedEntry(7), resolvedEntry(8)]);
    Course.find.mockReturnValue(found([course(7, 15), course(8, 18)]));

    const saved = await saveDraftSchedule(COORDINATOR, ID(5), ENTRIES, 3);

    expect(saved.approvedExtraHours).toBe(3);
  });

  test("keeps the stored extra hours when an advisor saves without sending any", async () => {
    const schedule = existing("DRAFT");
    schedule.approvedExtraHours = 3;
    Schedule.findOne.mockResolvedValue(schedule);
    resolveEntries.mockResolvedValue([resolvedEntry(7), resolvedEntry(8)]);
    Course.find.mockReturnValue(found([course(7, 15), course(8, 18)]));

    const saved = await saveDraftSchedule(ACTOR, ID(5), ENTRIES);

    expect(saved.approvedExtraHours).toBe(3);
  });

  test("an advisor cannot set extra hours", async () => {
    await expect(saveDraftSchedule(ACTOR, ID(5), ENTRIES, 3)).rejects.toMatchObject({
      statusCode: 403,
      code: "FORBIDDEN",
    });
  });
});
