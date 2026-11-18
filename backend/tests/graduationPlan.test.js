const {
  GRADUATION_MIN_SEMESTER,
  MAX_TERM_HOURS,
  buildPlanView,
  nextTerm,
  planTerms,
  semestersFor,
  validateAssignments,
} = require("../src/services/graduationPlan.service");

// The term in progress, then the three planned terms.
const WI = { season: "WINTER", academicYear: "2025-2026" };
const SP = { season: "SPRING", academicYear: "2025-2026" };
const SU = { season: "SUMMER", academicYear: "2025-2026" };
const WI2 = { season: "WINTER", academicYear: "2026-2027" };

const course = (courseId, creditHours, extra = {}) => ({
  courseId,
  courseCode: courseId.toUpperCase(),
  name: courseId,
  creditHours,
  recommendedSemester: 10,
  offeringSeasons: ["WINTER", "SPRING", "SUMMER"],
  prerequisites: [],
  ...extra,
});

const prereq = (id) => ({ courseId: id, courseCode: id.toUpperCase() });

const view = (remaining, overrides = {}) =>
  buildPlanView({
    terms: [WI, SP, SU, WI2],
    remaining,
    registered: [],
    stateByCourse: new Map(),
    mandatoryIds: new Set(),
    publishedByTerm: new Map(),
    profile: { currentSemester: 9, academicStanding: "GOOD_ACADEMIC_STANDING", gpa: 2 },
    extraHours: 0,
    ...overrides,
  });

const at = (courseId, term) => ({ courseId, ...term });

describe("plan terms", () => {
  it("lists students from semester 9 up and caps a term at 34 hours", () => {
    expect(GRADUATION_MIN_SEMESTER).toBe(9);
    expect(MAX_TERM_HOURS).toBe(34);
  });

  it("moves to the next term, changing the academic year only at Winter", () => {
    expect(nextTerm(WI)).toEqual(SP);
    expect(nextTerm(SP)).toEqual(SU);
    expect(nextTerm(SU)).toEqual(WI2);
  });

  it("shows the term in progress and plans the next Winter, Spring and Summer", () => {
    expect(planTerms(WI)).toEqual([WI, SP, SU, WI2]);
    expect(planTerms(SP)).toEqual([SP, SU, WI2, { season: "SPRING", academicYear: "2026-2027" }]);
    expect(planTerms(SU)).toEqual([
      SU,
      WI2,
      { season: "SPRING", academicYear: "2026-2027" },
      { season: "SUMMER", academicYear: "2026-2027" },
    ]);
  });

  it("advances the semester on Winter and Spring but not on Summer", () => {
    expect(semestersFor(planTerms(WI), 9)).toEqual([9, 10, 10, 11]);
    expect(semestersFor(planTerms(SP), 9)).toEqual([9, 9, 10, 11]);
  });
});

describe("buildPlanView", () => {
  it("offers a course in planned terms of its catalogue season, with a published offering, or in Summer", () => {
    const published = new Map([["WINTER 2026-2027", new Set(["a"])]]);
    const { courses } = view([course("a", 4, { offeringSeasons: ["WINTER", "SPRING"] })], {
      publishedByTerm: published,
    });
    // Not the Winter in progress: its courses are fixed.
    expect(courses[0].offeredIn).toEqual(["SPRING 2025-2026", "SUMMER 2025-2026", "WINTER 2026-2027"]);
    const springOnly = view([course("b", 4, { offeringSeasons: ["SPRING"] })]).courses[0];
    expect(springOnly.offeredIn).toEqual(["SPRING 2025-2026", "SUMMER 2025-2026"]);
  });

  it("drops the courses of the term in progress from the remaining ones", () => {
    const { courses, terms } = view([course("a", 4), course("r", 6)], {
      registered: [{ courseId: "r", courseCode: "R", name: "r", creditHours: 6 }],
    });
    expect(courses.map((c) => c.courseId)).toEqual(["a"]);
    expect(terms[0].registered).toHaveLength(1);
  });

  it("gives each term the standard allowance, and extra hours only to the term in progress", () => {
    const { terms } = view([], { extraHours: 4 });
    expect(terms.map((t) => t.allowedHours)).toEqual([28, 24, 24, 24]);
    expect(terms[0]).toMatchObject({ isCurrent: true, standardHours: 24, extraHours: 4, semester: 9 });
  });

  it("gives a probation student 25% fewer hours", () => {
    const { terms } = view([], { profile: { currentSemester: 9, academicStanding: "PROBATION", gpa: 3.8 } });
    expect(terms[1].allowedHours).toBe(18);
  });

  it("reports whether this term's schedule is processed", () => {
    expect(view([]).scheduleProcessed).toBe(true);
    expect(view([], { scheduleProcessed: false }).scheduleProcessed).toBe(false);
  });

  it("marks failed, unattended and mandatory courses, and the state of each prerequisite", () => {
    const states = new Map([
      ["a", "FAILED"],
      ["p", "UNATTENDED"],
    ]);
    const { courses } = view([course("a", 4, { prerequisites: [prereq("p"), prereq("q")] })], {
      stateByCourse: states,
      mandatoryIds: new Set(["a"]),
    });
    expect(courses[0]).toMatchObject({
      history: "FAILED",
      isMandatory: true,
      prerequisites: [
        { courseId: "p", state: "UNATTENDED" },
        { courseId: "q", state: "NONE" },
      ],
    });
  });
});

describe("validateAssignments", () => {
  const withPrereq = (state) =>
    view([course("p", 4), course("a", 4, { prerequisites: [prereq("p")] })], {
      stateByCourse: state ? new Map([["p", state]]) : new Map(),
    });

  it("allows a course whose prerequisite was failed", () => {
    expect(() => validateAssignments(withPrereq("FAILED"), [at("a", SP)])).not.toThrow();
  });

  it("locks a course whose prerequisite was never taken or unattended", () => {
    for (const state of [null, "UNATTENDED"]) {
      expect(() => validateAssignments(withPrereq(state), [at("a", SP)])).toThrow(
        expect.objectContaining({ code: "PREREQUISITES_NOT_MET" }),
      );
    }
  });

  it("allows it after its prerequisite is planned in an earlier term, not the same one", () => {
    expect(() => validateAssignments(withPrereq(null), [at("p", SP), at("a", SU)])).not.toThrow();
    expect(() => validateAssignments(withPrereq(null), [at("p", SP), at("a", SP)])).toThrow(
      expect.objectContaining({ code: "PREREQUISITES_NOT_MET" }),
    );
  });

  it("counts a prerequisite taken this term for every planned term", () => {
    expect(() => validateAssignments(withPrereq("IN_PROGRESS"), [at("a", SP)])).not.toThrow();
  });

  it("refuses a course in the term in progress, whose courses are fixed", () => {
    expect(() => validateAssignments(view([course("a", 4)]), [at("a", WI)])).toThrow(
      expect.objectContaining({ code: "CURRENT_TERM_FIXED" }),
    );
  });

  it("refuses a term whose season does not offer the course", () => {
    const v = view([course("a", 4, { offeringSeasons: ["SPRING"] })]);
    expect(() => validateAssignments(v, [at("a", WI2)])).toThrow(expect.objectContaining({ code: "COURSE_NOT_OFFERED" }));
  });

  it("saves a term over the allowance but refuses one above 34 hours", () => {
    const v = view([course("a", 20), course("b", 15)]);
    expect(() => validateAssignments(v, [at("a", SP), at("b", SU)])).not.toThrow();
    expect(() => validateAssignments(v, [at("a", SP), at("b", SP)])).toThrow(
      expect.objectContaining({ code: "TERM_OVER_MAX_HOURS" }),
    );
  });

  it("allows exactly 34 hours", () => {
    const v = view([course("a", 30), course("b", 4)]);
    expect(() => validateAssignments(v, [at("a", SP), at("b", SP)])).not.toThrow();
  });

  it("refuses unknown courses, repeats and terms outside the plan", () => {
    const v = view([course("a", 4)]);
    expect(() => validateAssignments(v, [at("x", SP)])).toThrow(expect.objectContaining({ code: "COURSE_NOT_REMAINING" }));
    expect(() => validateAssignments(v, [at("a", SP), at("a", SU)])).toThrow(
      expect.objectContaining({ code: "COURSE_ASSIGNED_TWICE" }),
    );
    expect(() => validateAssignments(v, [at("a", { season: "WINTER", academicYear: "2030-2031" })])).toThrow(
      expect.objectContaining({ code: "TERM_NOT_IN_PLAN" }),
    );
  });

  it("allows an empty or unfinished plan", () => {
    expect(validateAssignments(view([course("a", 4), course("b", 4)]), [at("a", SP)])).toEqual([
      { course: "a", season: "SPRING", academicYear: "2025-2026" },
    ]);
    expect(validateAssignments(view([course("a", 4)]), [])).toEqual([]);
  });
});
