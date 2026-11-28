import type { TranscriptCourse, TranscriptTerm } from "./types";

/** Each course's last result; later sittings and retakes replace earlier ones. */
function latestResults(terms: TranscriptTerm[]) {
  const results = new Map<string, TranscriptCourse>();
  for (const { sittings } of terms) {
    for (const { courses } of sittings) {
      for (const course of courses) results.set(course.courseId, course);
    }
  }
  return [...results.values()];
}

/**
 * Credit-hour weighted GPA over `terms` (oldest first).
 * ponytail: the schema leaves the official GPA rules open (Q21), so this can
 * differ slightly from studentProfile.gpa; use a backend value once one exists.
 */
export function cumulativeGpa(terms: TranscriptTerm[]) {
  let points = 0;
  let hours = 0;
  for (const course of latestResults(terms)) {
    points += course.gradePoints * course.creditHours;
    hours += course.creditHours;
  }
  return hours === 0 ? null : points / hours;
}

export function termCreditHours(term: TranscriptTerm) {
  let passed = 0;
  let attempted = 0;
  for (const course of latestResults([term])) {
    attempted += course.creditHours;
    if (course.passed) passed += course.creditHours;
  }
  return { passed, attempted };
}
