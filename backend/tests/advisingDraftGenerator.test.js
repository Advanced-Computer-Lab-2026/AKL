const mockSaveDraft = jest.fn();
const mockSlots = jest.fn();

jest.mock("../src/models", () => ({
  Schedule: { findOne: () => ({ lean: async () => null }) },
  SlotGroup: { find: () => ({ sort: () => ({ lean: async () => mockSlots() }) }) },
}));
jest.mock("../src/utils/term", () => ({ getCurrentTerm: async () => ({ _id: "term1", season: "WINTER" }) }));
jest.mock("../src/services/extraHoursRules.service", () => ({
  assertStaff: async () => {},
  studentFor: async () => ({ _id: "stu1", studentProfile: { currentSemester: 5 } }),
  assertAssignedAdvisor: () => {},
  allowance: () => ({ standard: 30 }),
  allowanceWithProject: (allowed) => allowed,
  fail: (message, code) => {
    throw Object.assign(new Error(message), { code });
  },
}));
jest.mock("../src/services/advisingLifecycle.service", () => ({ saveDraft: (...args) => mockSaveDraft(...args) }));

const mockEligible = jest.fn();
const mockMandatory = jest.fn();
jest.mock("../src/services/eligibleCourses.service", () => ({ findEligibleOfferings: () => mockEligible() }));
jest.mock("../src/services/mandatoryCourses.service", () => ({ getMandatoryCourses: () => mockMandatory() }));

const { autoDraft } = require("../src/services/advisingDraftGenerator.service");

const advisor = { _id: "adv1", role: "ADVISOR" };
/** A course with `hours` of lectures only, one lecture slot a day at a different time. */
const course = (code, semester, hours, id = code) => ({
  offering: { _id: `o-${id}` },
  course: { _id: `c-${id}`, code, name: code, recommendedSemester: semester, lectureHours: hours, tutorialHours: 0, labHours: 0 },
});
const lectureSlot = (offeringId, day, startTime, endTime) => ({
  _id: `s-${offeringId}-${day}-${startTime}`,
  offering: offeringId,
  type: "LECTURE",
  groupNumber: 1,
  day,
  startTime,
  endTime,
  room: "H1",
  maxCapacity: 250,
  assignedCount: 0,
});

beforeEach(() => {
  mockSaveDraft.mockReset();
  mockSlots.mockReset();
});

describe("autoDraft", () => {
  test("includes mandatory courses, keeps the reserve free and saves a draft", async () => {
    // Allowance 30, reserve 6: mandatory 3 + semester courses up to 24 hours in total.
    const mandatory = course("MAND 101", 3, 3);
    const semester = ["A 501", "B 501", "C 501", "D 501", "E 501", "F 501", "G 501", "H 501", "I 501"].map((c) =>
      course(c, 5, 3),
    );
    mockEligible.mockResolvedValue([...semester, mandatory]);
    mockMandatory.mockResolvedValue({ mandatoryCourses: [{ courseId: "c-MAND 101", courseCode: "MAND 101", creditHours: 3 }] });
    const starts = ["08:15", "10:00", "11:45", "13:45", "15:45"];
    const ends = ["09:45", "11:30", "13:15", "15:15", "17:15"];
    mockSlots.mockReturnValue(
      [mandatory, ...semester].flatMap(({ offering }, i) =>
        ["SATURDAY", "SUNDAY", "MONDAY"].map((day) => lectureSlot(offering._id, day, starts[i % 5], ends[i % 5])),
      ),
    );

    const result = await autoDraft(advisor, "stu1");

    expect(result.saved).toBe(true);
    expect(result.workflowStatus).toBe("DRAFT");
    expect(result.courses[0]).toMatchObject({ courseCode: "MAND 101", mandatory: true });
    expect(result.hours.total).toBeLessThanOrEqual(24);
    expect(result.hours.spare).toBeGreaterThanOrEqual(6);
    expect(result.dropped.length).toBeGreaterThan(0);
    expect(mockSaveDraft).toHaveBeenCalledTimes(1);
    const entries = mockSaveDraft.mock.calls[0][2];
    expect(entries.map((e) => e.offering)).toContain("o-MAND 101");
    expect(entries.every((e) => typeof e.lectureSlot === "string")).toBe(true);
  });

  test("a dry run saves nothing", async () => {
    const only = course("A 501", 5, 3);
    mockEligible.mockResolvedValue([only]);
    mockMandatory.mockResolvedValue({ mandatoryCourses: [] });
    mockSlots.mockReturnValue([lectureSlot("o-A 501", "SATURDAY", "08:15", "09:45")]);

    const result = await autoDraft(advisor, "stu1", { dryRun: true });

    expect(result.saved).toBe(false);
    expect(mockSaveDraft).not.toHaveBeenCalled();
  });

  test("a mandatory course is kept even when it alone exceeds the room left", async () => {
    const mandatory = course("MAND 101", 3, 30);
    mockEligible.mockResolvedValue([mandatory, course("A 501", 5, 3)]);
    mockMandatory.mockResolvedValue({ mandatoryCourses: [{ courseId: "c-MAND 101", courseCode: "MAND 101", creditHours: 30 }] });
    mockSlots.mockReturnValue([
      lectureSlot("o-MAND 101", "SATURDAY", "08:15", "09:45"),
      lectureSlot("o-MAND 101", "SUNDAY", "08:15", "09:45"),
      lectureSlot("o-A 501", "MONDAY", "08:15", "09:45"),
    ]);

    const result = await autoDraft(advisor, "stu1", { dryRun: true });

    expect(result.courses.map((c) => c.courseCode)).toEqual(["MAND 101"]);
    expect(result.dropped.map((c) => c.courseCode)).toEqual(["A 501"]);
  });

  test("throws NO_CLASH_FREE_SCHEDULE when the mandatory courses cannot be placed", async () => {
    const a = course("MAND 101", 3, 3);
    const b = course("MAND 102", 3, 3);
    mockEligible.mockResolvedValue([a, b]);
    mockMandatory.mockResolvedValue({
      mandatoryCourses: [
        { courseId: "c-MAND 101", courseCode: "MAND 101", creditHours: 3 },
        { courseId: "c-MAND 102", courseCode: "MAND 102", creditHours: 3 },
      ],
    });
    mockSlots.mockReturnValue([
      lectureSlot("o-MAND 101", "SATURDAY", "08:15", "09:45"),
      lectureSlot("o-MAND 102", "SATURDAY", "08:15", "09:45"),
    ]);

    await expect(autoDraft(advisor, "stu1", { dryRun: true })).rejects.toMatchObject({ code: "NO_CLASH_FREE_SCHEDULE" });
  });
});
