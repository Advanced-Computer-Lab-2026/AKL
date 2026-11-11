const { GRADUATION_MIN_SEMESTER, READINESS, assess, checkSelection, nextTerm } = require("../src/services/graduationPlan.service");

const course = (courseId, creditHours, extra = {}) => ({
  courseId,
  courseCode: courseId.toUpperCase(),
  name: courseId,
  creditHours,
  offeringSeasons: ["WINTER", "SPRING", "SUMMER"],
  prerequisites: [],
  ...extra,
});

const run = (remaining, overrides = {}) =>
  assess({
    remaining,
    passedIds: new Set(),
    failedIds: new Set(),
    season: "SPRING",
    allowedHours: 24,
    ...overrides,
  });

describe("nextTerm", () => {
  it("moves Winter to Spring and Spring to Summer within the same academic year", () => {
    expect(nextTerm({ season: "WINTER", academicYear: "2025-2026" })).toEqual({ season: "SPRING", academicYear: "2025-2026" });
    expect(nextTerm({ season: "SPRING", academicYear: "2025-2026" })).toEqual({ season: "SUMMER", academicYear: "2025-2026" });
  });

  it("moves Summer to the next Winter, which starts the next academic year", () => {
    expect(nextTerm({ season: "SUMMER", academicYear: "2025-2026" })).toEqual({ season: "WINTER", academicYear: "2026-2027" });
  });
});

describe("assess", () => {
  it("lists students from semester 9 up", () => {
    expect(GRADUATION_MIN_SEMESTER).toBe(9);
  });

  it("is READY when every course is offered, prerequisites are passed and the hours fit", () => {
    const result = run([course("a", 12), course("b", 12)]);
    expect(result).toMatchObject({ status: READINESS.READY, placeableHours: 24, overBy: 0, blockedCount: 0 });
  });

  it("is READY with no remaining courses", () => {
    expect(run([]).status).toBe(READINESS.READY);
  });

  it("blocks a course that is not offered in the target season", () => {
    const result = run([course("a", 4, { offeringSeasons: ["WINTER"] })]);
    expect(result.status).toBe(READINESS.NOT_READY);
    expect(result.courses[0]).toMatchObject({
      canPlace: false,
      problems: [{ type: "NOT_OFFERED_IN_SEASON", season: "SPRING" }],
    });
  });

  it("blocks a course whose prerequisite is not passed, and lists the missing codes", () => {
    const prerequisites = [{ courseId: "p1", courseCode: "P1" }, { courseId: "p2", courseCode: "P2" }];
    const result = run([course("a", 4, { prerequisites })], { passedIds: new Set(["p1"]) });
    expect(result.courses[0].canPlace).toBe(false);
    expect(result.courses[0].problems).toEqual([{ type: "UNMET_PREREQUISITES", courseCodes: ["P2"] }]);
  });

  it("allows a course whose prerequisites are all passed", () => {
    const prerequisites = [{ courseId: "p1", courseCode: "P1" }];
    const result = run([course("a", 4, { prerequisites })], { passedIds: new Set(["p1"]) });
    expect(result.courses[0].canPlace).toBe(true);
  });

  it("is NOT_READY when the placeable hours exceed the allowance, and says by how much", () => {
    const result = run([course("a", 14), course("b", 14)]);
    expect(result).toMatchObject({ status: READINESS.NOT_READY, placeableHours: 28, overBy: 4 });
  });

  it("does not count blocked courses toward the hours", () => {
    const result = run([course("a", 20), course("b", 20, { offeringSeasons: ["WINTER"] })]);
    expect(result.placeableHours).toBe(20);
    expect(result.overBy).toBe(0);
  });

  it("offers an exit exam when exactly one blocked course was previously failed", () => {
    const result = run([course("a", 4), course("b", 4, { offeringSeasons: ["WINTER"] })], { failedIds: new Set(["b"]) });
    expect(result.status).toBe(READINESS.EXIT_EXAM_POSSIBLE);
    expect(result.courses[1].previouslyFailed).toBe(true);
  });

  it("does not offer an exit exam when the one blocked course was never failed", () => {
    const result = run([course("b", 4, { offeringSeasons: ["WINTER"] })]);
    expect(result.status).toBe(READINESS.NOT_READY);
  });

  it("does not offer an exit exam when two courses are blocked", () => {
    const blocked = { offeringSeasons: ["WINTER"] };
    const result = run([course("a", 4, blocked), course("b", 4, blocked)], { failedIds: new Set(["a", "b"]) });
    expect(result.status).toBe(READINESS.NOT_READY);
  });

  it("does not offer an exit exam when the hours are over the limit as well", () => {
    const result = run([course("a", 30), course("b", 4, { offeringSeasons: ["WINTER"] })], { failedIds: new Set(["b"]) });
    expect(result.status).toBe(READINESS.NOT_READY);
  });

  it("applies no hour limit when the allowance is undefined", () => {
    const result = run([course("a", 99)], { allowedHours: null });
    expect(result).toMatchObject({ status: READINESS.READY, overBy: 0 });
  });
});

describe("checkSelection", () => {
  const readiness = run([course("a", 14), course("b", 14), course("c", 4)]);

  it("sums the selected hours and lists the courses still unassigned", () => {
    expect(checkSelection(readiness, new Set(["a", "c"]))).toEqual({
      selectedHours: 18,
      allowedHours: 24,
      overBy: 0,
      unassignedCourseIds: ["b"],
    });
  });

  it("reports how far the selection is over the allowance", () => {
    expect(checkSelection(readiness, new Set(["a", "b"]))).toMatchObject({ selectedHours: 28, overBy: 4 });
  });

  it("has every course unassigned for an empty selection", () => {
    expect(checkSelection(readiness, new Set()).unassignedCourseIds).toEqual(["a", "b", "c"]);
  });
});
