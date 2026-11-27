import { formatTerm } from "@/lib/terms";
import type {
  PlanAssignment,
  PlanCourse,
  PlanStructure,
  PlanTerm,
  PlanTermRef,
  StudentGraduationPlan,
} from "./api";

/** "SPRING 2026-2027": one key per plan term. */
export const termKey = (term: PlanTermRef) =>
  `${term.season} ${term.academicYear}`;

export const termName = (term: PlanTermRef) => formatTerm(term);

/** Course id -> the key of the term it is assigned to. */
export type AssignmentMap = ReadonlyMap<string, string>;

export const toAssignmentMap = (assignments: readonly PlanAssignment[]) =>
  new Map(assignments.map((a) => [a.courseId, termKey(a)]));

export const toAssignments = (
  map: AssignmentMap,
  terms: readonly PlanTermRef[],
): PlanAssignment[] =>
  [...map].flatMap(([courseId, key]) => {
    const term = terms.find((t) => termKey(t) === key);
    return term
      ? [{ courseId, season: term.season, academicYear: term.academicYear }]
      : [];
  });

/**
 * The prerequisites still missing for a course in plan term `index`. A passed
 * or failed one counts as taken; one taken now counts for the later terms; one
 * planned in an earlier term counts too. Never taken or unattended doesn't.
 * Mirrors the server's check.
 */
export function missingPrerequisites(
  course: PlanCourse,
  index: number,
  map: AssignmentMap,
  terms: readonly PlanTermRef[],
) {
  const keys = terms.map(termKey);
  return course.prerequisites.filter((p) => {
    if (p.state === "PASSED" || p.state === "FAILED") return false;
    if (p.state === "IN_PROGRESS" && index > 0) return false;
    const at = map.get(p.courseId);
    return at === undefined || keys.indexOf(at) >= index;
  });
}

/**
 * Drops assignments a change made invalid (a course whose prerequisite moved
 * to the same or a later term, or was unassigned). Returns the dropped codes.
 */
export function dropBrokenAssignments(
  map: Map<string, string>,
  courses: readonly PlanCourse[],
  terms: readonly PlanTermRef[],
) {
  const keys = terms.map(termKey);
  const dropped: string[] = [];
  let changed = true;
  while (changed) {
    changed = false;
    for (const course of courses) {
      const at = map.get(course.courseId);
      if (at === undefined) continue;
      if (missingPrerequisites(course, keys.indexOf(at), map, terms).length) {
        map.delete(course.courseId);
        dropped.push(course.courseCode);
        changed = true;
      }
    }
  }
  return dropped;
}

/** Hours in a term: the courses registered now plus the assigned ones. */
export function termHours(
  term: PlanTerm,
  courses: readonly PlanCourse[],
  map: AssignmentMap,
) {
  const key = termKey(term);
  return (
    term.registered.reduce((total, c) => total + c.creditHours, 0) +
    courses
      .filter((c) => map.get(c.courseId) === key)
      .reduce((total, c) => total + c.creditHours, 0)
  );
}

/** Usually taken in an earlier semester than the one the student is in during this term. */
export const isBehind = (course: PlanCourse, term: PlanTerm) =>
  course.recommendedSemester < term.semester;

/**
 * The order courses are listed in a term: those usually taken in this
 * semester, then those the student owes (failed, dropped for attendance, or
 * usually taken in an earlier semester), then the rest.
 */
export function rankInTerm(course: PlanCourse, term: PlanTerm) {
  if (course.recommendedSemester === term.semester) return 0;
  if (course.history !== null || course.isMandatory || isBehind(course, term))
    return 1;
  return 2;
}

/**
 * Which terms are in the plan: the term in progress and every Winter and
 * Spring up to semester 10 always; a Summer when it was added (and the term
 * before it is in the plan); the first `extraTerms` terms after semester 10.
 * Mirrors the server.
 */
export function includedTerms(
  terms: readonly PlanTerm[],
  { summers, extraTerms }: PlanStructure,
) {
  const included: boolean[] = [];
  let extraSeen = 0;
  terms.forEach((term, index) => {
    if (term.kind === "CURRENT" || term.kind === "BASE") included.push(true);
    else if (term.kind === "EXTRA") {
      extraSeen += 1;
      included.push(extraSeen <= extraTerms);
    } else {
      included.push(
        summers.includes(term.academicYear) && included[index - 1] === true,
      );
    }
  });
  return included;
}

/**
 * The most hours each term may hold (null for a term not in the plan): the
 * term in progress its allowance, Summer 12, a Winter or Spring its standard
 * allowance, or 34 in the plan's last academic year (the one the last term with
 * courses belongs to) unless the student is on probation. Mirrors the server.
 */
export function termLimits(
  { terms, maxTermHours, summerMaxHours, isProbation }: StudentGraduationPlan,
  hours: readonly number[],
  included: readonly boolean[],
) {
  const last = lastPlannedIndex(hours, included);
  return terms.map((term, i): number | null => {
    if (!included[i]) return null;
    if (term.season === "SUMMER") return summerMaxHours;
    if (i === 0) return term.allowedHours;
    if (isProbation === false && isInLastYear(terms, i, last))
      return maxTermHours;
    return term.allowedHours ?? maxTermHours;
  });
}

/**
 * The most hours a draft may hold per term when saved: 34 in any Winter or
 * Spring (so moving the plan's last year never blocks a save), otherwise the
 * term's own limit. Submitting uses termLimits. Mirrors the server.
 */
export function termSaveLimits(
  plan: StudentGraduationPlan,
  hours: readonly number[],
  included: readonly boolean[],
) {
  return termLimits(plan, hours, included).map((limit, i) =>
    limit !== null &&
    i > 0 &&
    plan.isProbation === false &&
    plan.terms[i].season !== "SUMMER"
      ? Math.max(limit, plan.maxTermHours)
      : limit,
  );
}

/** The last term of the plan that has courses: the estimated graduation term. */
export function lastPlannedIndex(
  hours: readonly number[],
  included: readonly boolean[],
) {
  let last = 0;
  hours.forEach((h, i) => {
    if (included[i] && h > 0) last = i;
  });
  return last;
}

/**
 * Whether term `index` is in the plan's last academic year: the one the last
 * term with courses belongs to (Winter 2026 and Spring 2027 are one year, with
 * the Summer after them). The term in progress never counts.
 */
export const isInLastYear = (
  terms: readonly PlanTermRef[],
  index: number,
  last: number,
) => index > 0 && terms[index].academicYear === terms[last].academicYear;
