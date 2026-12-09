const { optimize, weekStats, slotsNeeded } = require("../src/utils/scheduleOptimizer");
const { planCohort } = require("../src/services/scheduleGenerator.service");
const { findClash } = require("../src/services/scheduleEntry.service");
const { layoutCohortSlots } = require("../src/scripts/seedCatalogue");
const { MOCK_COURSES } = require("../src/scripts/seedData");

const slot = (id, day, startTime, endTime) => ({ id, day, startTime, endTime });
const P1 = ["08:15", "09:45"];
const P2 = ["10:00", "11:30"];
const P3 = ["11:45", "13:15"];
const P4 = ["13:45", "15:15"];

describe("optimize", () => {
  test("sticks classes together instead of leaving a gap", () => {
    const fixed = [slot("L", "SATURDAY", ...P1)];
    const items = [
      {
        need: 1,
        // The first candidate leaves a gap after the lecture; the second is right after it.
        candidates: [slot("far", "SATURDAY", ...P3), slot("near", "SATURDAY", ...P2)],
      },
    ];
    const [[picked]] = optimize(items, fixed);
    expect(picked.id).toBe("near");
    expect(weekStats([...fixed, picked])).toEqual({ gaps: 0, days: 1 });
  });

  test("prefers an already used day over a new one", () => {
    const fixed = [slot("L", "SATURDAY", ...P1)];
    const [[picked]] = optimize(
      [{ need: 1, candidates: [slot("other-day", "SUNDAY", ...P1), slot("same-day", "SATURDAY", ...P2)] }],
      fixed,
    );
    expect(picked.id).toBe("same-day");
  });

  test("never picks clashing slots and picks two distinct slots for a two-slot course", () => {
    const items = [
      { need: 2, candidates: [slot("a", "SATURDAY", ...P1), slot("b", "SATURDAY", ...P1), slot("c", "SUNDAY", ...P1)] },
    ];
    const [picks] = optimize(items);
    expect(picks).toHaveLength(2);
    expect(new Set(picks.map((p) => p.id)).size).toBe(2);
    expect(findClash(picks)).toBeNull();
  });

  test("returns null when no clash-free week exists", () => {
    const items = [{ need: 1, candidates: [slot("a", "SATURDAY", ...P1)] }];
    expect(optimize(items, [slot("L", "SATURDAY", ...P1)])).toBeNull();
    expect(optimize([{ need: 1, candidates: [] }])).toBeNull();
  });

  test("weekStats counts idle periods between classes", () => {
    expect(weekStats([slot("a", "SATURDAY", ...P1), slot("b", "SATURDAY", ...P2)]).gaps).toBe(0);
    expect(weekStats([slot("a", "SATURDAY", ...P1), slot("b", "SATURDAY", ...P3)]).gaps).toBe(1);
    expect(weekStats([slot("a", "SATURDAY", ...P1), slot("b", "SATURDAY", ...P4)]).gaps).toBe(2);
  });

  test("slotsNeeded matches the catalogue rule", () => {
    expect([0, 1, 2, 3, 4, 5, 6].map(slotsNeeded)).toEqual([0, 0, 1, 1, 2, 2, 2]);
  });
});

/** The Winter 2027 seed layout for a major and semester, in the shape planCohort takes. */
const cohortCourses = (major, semester, cohortSize = 600) => {
  const all = MOCK_COURSES.map((c) => ({ ...c, key: c.code }));
  const slots = layoutCohortSlots(all, cohortSize);
  return all
    .filter((c) => c.majors.includes(major) && c.recommendedSemester === semester)
    .map((c) => ({
      offering: `o-${c.code}`,
      course: `c-${c.code}`,
      code: c.code,
      lectureHours: c.lectureHours,
      tutorialHours: c.tutorialHours,
      labHours: c.labHours,
      slots: Object.fromEntries(
        ["LECTURE", "TUTORIAL", "LAB"].map((type) => [
          type,
          slots
            .filter((s) => s.key === c.code && s.type === type)
            .map((s) => ({
              id: `${s.key}|${s.type}|${s.groupNumber}`,
              type,
              groupNumber: s.groupNumber,
              day: s.day,
              startTime: s.startTime,
              endTime: s.endTime,
              room: s.room,
              remaining: Math.floor(s.maxCapacity / c.majors.length),
            })),
        ]),
      ),
    }));
};

describe("planCohort", () => {
  test.each([
    ["CS", 5],
    ["DMET", 5],
    ["CS", 7],
    ["CS", 1],
    ["DMET", 3],
  ])("seats 480 %s semester %i students without clashes or overbooking", (major, semester) => {
    const courses = cohortCourses(major, semester);
    const plan = planCohort(courses, 480);

    expect(plan.groups.reduce((n, g) => n + g.size, 0)).toBe(480);
    const used = new Map();
    for (const g of plan.groups) {
      expect(g.templates.reduce((n, t) => n + t.size, 0)).toBe(g.size);
      for (const slotsOfTemplate of [g.lectureSlots]) expect(findClash(slotsOfTemplate)).toBeNull();
      for (const t of g.templates) {
        expect(findClash([...g.lectureSlots, ...t.slots])).toBeNull();
        for (const s of t.slots) used.set(s.id, (used.get(s.id) ?? 0) + t.size);
      }
      for (const s of g.lectureSlots) used.set(s.id, (used.get(s.id) ?? 0) + g.size);
    }
    const capacity = new Map(courses.flatMap((c) => Object.values(c.slots).flat()).map((s) => [s.id, s.remaining]));
    for (const [id, count] of used) expect(count).toBeLessThanOrEqual(capacity.get(id));
    expect(plan.templateCount).toBe(plan.groups.reduce((n, g) => n + g.templates.length, 0));
  });

  test("a requested number of templates per group splits every group evenly", () => {
    const courses = cohortCourses("CS", 5);
    const minimum = planCohort(courses, 480).mostTemplatesInAGroup;
    const plan = planCohort(courses, 480, { templatesPerGroup: minimum + 4 });
    expect(plan.groups.reduce((n, g) => n + g.size, 0)).toBe(480);
    expect(plan.groups.every((g) => g.templates.every((t) => t.size <= Math.ceil(g.size / (minimum + 4))))).toBe(true);
  });

  test("throws INSUFFICIENT_CAPACITY when the slots cannot seat the cohort", () => {
    const courses = cohortCourses("CS", 5, 20); // seats for 20 students only
    expect(() => planCohort(courses, 480)).toThrow(expect.objectContaining({ code: "INSUFFICIENT_CAPACITY", statusCode: 409 }));
  });

  test("groups can be planned alone, and templates planned later for those saved groups", () => {
    const courses = cohortCourses("CS", 5);
    const groupsOnly = planCohort(courses, 480, { withTemplates: false });
    expect(groupsOnly.groups.every((g) => g.templates.length === 0)).toBe(true);

    const saved = groupsOnly.groups.map((g) => ({ groupNumber: g.groupNumber, courses: g.courses, lectureSlots: g.lectureSlots }));
    const later = planCohort(courses, 480, { existingGroups: saved });
    expect(later.groups.map((g) => g.size)).toEqual(groupsOnly.groups.map((g) => g.size));
    for (const g of later.groups) {
      expect(g.templates.reduce((n, t) => n + t.size, 0)).toBe(g.size);
      for (const t of g.templates) expect(findClash([...g.lectureSlots, ...t.slots])).toBeNull();
    }
  });

  test("a requested number of groups splits the cohort evenly", () => {
    const courses = cohortCourses("CS", 5);
    const minimum = planCohort(courses, 480, { withTemplates: false }).groups.length;
    const plan = planCohort(courses, 480, { groupCount: minimum + 2, withTemplates: false });
    expect(plan.groups.reduce((n, g) => n + g.size, 0)).toBe(480);
    expect(plan.groups.every((g) => g.size <= Math.ceil(480 / (minimum + 2)))).toBe(true);
  });

  test("template identifiers restart at 1 in every group", () => {
    const plan = planCohort(cohortCourses("CS", 5), 480);
    for (const g of plan.groups) {
      expect(g.templates.map((t) => t.templateIdentifier)).toEqual(g.templates.map((_, i) => String(i + 1)));
    }
  });
});
