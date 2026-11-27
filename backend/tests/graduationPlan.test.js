const {
  GRADUATION_LAST_SEMESTER,
  MAX_EXTRA_TERMS,
  MAX_SUMMER_HOURS,
  MAX_TERM_HOURS,
  buildPlanView,
  candidateTerms,
  includedTerms,
  nextTerm,
  semestersFor,
  validateAssignments,
} = require("../src/services/graduationPlan.service");

// A semester 9 student in Winter: Winter (current), Spring (semester 10), Summer,
// then Winter 2026-2027 (semester 11, a term the advisor may add).
const WI = { season: "WINTER", academicYear: "2025-2026" };
const SP = { season: "SPRING", academicYear: "2025-2026" };
const SU = { season: "SUMMER", academicYear: "2025-2026" };
const WI2 = { season: "WINTER", academicYear: "2026-2027" };
const SP2 = { season: "SPRING", academicYear: "2026-2027" };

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

const profile = (currentSemester, academicStanding = "GOOD_ACADEMIC_STANDING", gpa = 2) => ({
  currentSemester,
  academicStanding,
  gpa,
});

const view = (remaining, overrides = {}) =>
  buildPlanView({
    terms: [WI, SP, SU, WI2],
    remaining,
    registered: [],
    stateByCourse: new Map(),
    mandatoryIds: new Set(),
    publishedByTerm: new Map(),
    profile: profile(9),
    extraHours: 0,
    ...overrides,
  });

/** A semester 7 student in Winter, with every candidate term up to semester 10 and beyond. */
const longView = (remaining, overrides = {}) =>
  view(remaining, { terms: candidateTerms(WI, 7), profile: profile(7), ...overrides });

const at = (courseId, term) => ({ courseId, ...term });
const WITH_SUMMER = { summers: ["2025-2026"] };

describe("plan terms", () => {
  it("runs to semester 10, lets 6 terms be added, and caps the last year at 34 and Summer at 12", () => {
    expect(GRADUATION_LAST_SEMESTER).toBe(10);
    expect(MAX_EXTRA_TERMS).toBe(6);
    expect(MAX_TERM_HOURS).toBe(34);
    expect(MAX_SUMMER_HOURS).toBe(12);
  });

  it("moves to the next term, changing the academic year only at Winter", () => {
    expect(nextTerm(WI)).toEqual(SP);
    expect(nextTerm(SP)).toEqual(SU);
    expect(nextTerm(SU)).toEqual(WI2);
  });

  it("lists every term up to semester 10, then the terms an advisor may add", () => {
    const terms = candidateTerms(SP, 3);
    const semesters = semestersFor(terms, 3);
    expect(terms.slice(0, 4)).toEqual([SP, SU, WI2, SP2]);
    // Semesters 4 to 10, then six more Winter or Spring terms.
    const winterSpring = semesters.filter((_, i) => i > 0 && terms[i].season !== "SUMMER");
    expect(winterSpring).toEqual([4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16]);
  });

  it("advances the semester on Winter and Spring but not on Summer", () => {
    expect(semestersFor([WI, SP, SU, WI2], 9)).toEqual([9, 10, 10, 11]);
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

  it("tells the term in progress, the terms up to semester 10, Summers and added terms apart", () => {
    expect(view([]).terms.map((t) => t.kind)).toEqual(["CURRENT", "BASE", "SUMMER", "EXTRA"]);
  });

  it("gives each term the standard allowance, Summer at most 12, and extra hours only to the term in progress", () => {
    const { terms } = view([], { extraHours: 4 });
    expect(terms.map((t) => t.allowedHours)).toEqual([28, 24, 12, 24]);
    expect(terms[0]).toMatchObject({ isCurrent: true, standardHours: 24, extraHours: 4, semester: 9 });
  });

  it("gives a probation student 25% fewer hours", () => {
    const v = view([], { profile: profile(9, "PROBATION", 3.8) });
    expect(v.isProbation).toBe(true);
    expect(v.terms[1].allowedHours).toBe(18);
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

describe("includedTerms", () => {
  it("always keeps the term in progress and every Winter and Spring up to semester 10", () => {
    expect(includedTerms(view([]))).toEqual([true, true, false, false]);
  });

  it("adds a Summer and the terms after semester 10 only when the advisor added them", () => {
    expect(includedTerms(view([]), { summers: ["2025-2026"], extraTerms: 1 })).toEqual([true, true, true, true]);
  });

  it("drops a Summer that follows a term not in the plan", () => {
    const v = longView([]);
    const lastBase = v.terms.findLastIndex((t) => t.kind === "BASE");
    const summerAfterExtra = v.terms.findIndex((t, i) => i > lastBase + 1 && t.kind === "SUMMER");
    const included = includedTerms(v, { summers: [v.terms[summerAfterExtra].academicYear] });
    expect(included[summerAfterExtra]).toBe(false);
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
    expect(() => validateAssignments(withPrereq(null), [at("p", SP), at("a", SU)], WITH_SUMMER)).not.toThrow();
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
    expect(() => validateAssignments(v, [at("a", WI2)], { extraTerms: 1 })).toThrow(
      expect.objectContaining({ code: "COURSE_NOT_OFFERED" }),
    );
  });

  it("refuses a Summer or an added term the advisor didn't add", () => {
    const v = view([course("a", 4)]);
    expect(() => validateAssignments(v, [at("a", SU)])).toThrow(expect.objectContaining({ code: "TERM_NOT_IN_PLAN" }));
    expect(() => validateAssignments(v, [at("a", WI2)])).toThrow(expect.objectContaining({ code: "TERM_NOT_IN_PLAN" }));
    expect(() => validateAssignments(v, [at("a", SU)], WITH_SUMMER)).not.toThrow();
    expect(() => validateAssignments(v, [at("a", WI2)], { extraTerms: 1 })).not.toThrow();
  });

  it("lets a term in the plan's last year go up to 34 hours, but not above", () => {
    const v = view([course("a", 30), course("b", 4), course("c", 1)]);
    expect(() => validateAssignments(v, [at("a", SP), at("b", SP)])).not.toThrow();
    expect(() => validateAssignments(v, [at("a", SP), at("b", SP), at("c", SP)])).toThrow(
      expect.objectContaining({ code: "TERM_OVER_MAX_HOURS", message: expect.stringContaining("34-hour") }),
    );
  });

  it("saves a term before the last year above its allowance, up to 34, but submitting keeps the allowance", () => {
    const v = longView([course("a", 30), course("b", 4)]);
    const later = v.terms.findLast((t) => t.kind === "BASE");
    // With a course in the last term, Spring (semester 8, 24 h) is no longer in the last year,
    // but moving the last year must not stop the draft from saving.
    expect(() => validateAssignments(v, [at("a", SP), at("b", later)])).not.toThrow();
    expect(() => validateAssignments(v, [at("a", SP), at("b", later)], {}, { isSubmitting: true })).toThrow(
      expect.objectContaining({ code: "TERM_OVER_MAX_HOURS", message: expect.stringContaining("24-hour") }),
    );
  });

  it("counts a year as one academic year: adding a Winter of the next year takes the 34 hours off Spring", () => {
    const v = view([course("a", 30), course("b", 4)]);
    // Spring 2025-2026 alone is the last year, so it may submit with 34 hours.
    expect(() => validateAssignments(v, [at("a", SP), at("b", SP)], {}, { isSubmitting: true })).not.toThrow();
    // Winter 2026-2027 is a later year: Spring is no longer in the last year, so 34 hours is too many to submit,
    // though the draft itself still saves.
    const v3 = view([course("a", 30), course("b", 4), course("b2", 1)]);
    expect(() => validateAssignments(v3, [at("a", SP), at("b", SP), at("b2", WI2)], { extraTerms: 1 })).not.toThrow();
    expect(() =>
      validateAssignments(view([course("a", 30), course("b", 4), course("b2", 1)]), [at("a", SP), at("b", SP), at("b2", WI2)], { extraTerms: 1 }, { isSubmitting: true }),
    ).toThrow(expect.objectContaining({ code: "TERM_OVER_MAX_HOURS", message: expect.stringContaining("Spring") }));
  });

  it("keeps a probation student to the allowance even in the last year", () => {
    const v = view([course("a", 20)], { profile: profile(9, "PROBATION", 3.8) });
    expect(() => validateAssignments(v, [at("a", SP)])).toThrow(
      expect.objectContaining({ code: "TERM_OVER_MAX_HOURS", message: expect.stringContaining("18-hour") }),
    );
  });

  it("allows exactly 12 hours in Summer and refuses more", () => {
    expect(() => validateAssignments(view([course("a", 12)]), [at("a", SU)], WITH_SUMMER)).not.toThrow();
    expect(() => validateAssignments(view([course("a", 13)]), [at("a", SU)], WITH_SUMMER)).toThrow(
      expect.objectContaining({ code: "TERM_OVER_MAX_HOURS", message: expect.stringContaining("12-hour") }),
    );
  });

  it("refuses unknown courses, repeats and terms outside the plan", () => {
    const v = view([course("a", 4)]);
    expect(() => validateAssignments(v, [at("x", SP)])).toThrow(expect.objectContaining({ code: "COURSE_NOT_REMAINING" }));
    expect(() => validateAssignments(v, [at("a", SP), at("a", SU)], WITH_SUMMER)).toThrow(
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
