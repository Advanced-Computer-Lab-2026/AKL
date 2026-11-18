import type { PlanAssignment, PlanCourse, PlanTerm, PlanTermRef } from "./api";

/** "SPRING 2026-2027": one key per plan term. */
export const termKey = (term: PlanTermRef) =>
  `${term.season} ${term.academicYear}`;

export const termName = (term: PlanTermRef) =>
  `${term.season.charAt(0)}${term.season.slice(1).toLowerCase()} ${term.academicYear}`;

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

/** The order courses are listed in a term: mandatory, then usual for the semester, then the rest. */
export function rankInTerm(course: PlanCourse, term: PlanTerm) {
  if (course.isMandatory) return 0;
  if (course.recommendedSemester === term.semester) return 1;
  return 2;
}
