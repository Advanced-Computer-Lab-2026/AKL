import { apiRequest } from "@/lib/api";

import type {
  CourseRef,
  MyPreferences,
  PreferenceItemInput,
  StudentPreferences,
} from "./types";

export function studentPreferencesPath(studentId: string) {
  return `/students/${encodeURIComponent(studentId)}/scheduling-preferences`;
}

/** GET /students/:studentId/scheduling-preferences (#58, advisors and coordinators) */
export function fetchStudentPreferences(token: string, path: string) {
  return apiRequest<StudentPreferences>(path, { token });
}

/* The advising student's own preferences (#57) */

const MY_PREFERENCES_PATH = "/students/me/scheduling-preferences";

/** GET: saved preferences, the term's advising deadline and whether it's open. */
export function fetchMyPreferences(token: string) {
  return apiRequest<MyPreferences>(MY_PREFERENCES_PATH, { token });
}

/** PUT: replaces all of the student's preferences for the current term. */
export function saveMyPreferences(
  token: string | null,
  body: { items: PreferenceItemInput[]; note?: string },
) {
  return apiRequest<unknown>(MY_PREFERENCES_PATH, {
    method: "PUT",
    body,
    token,
  });
}

/**
 * Courses the student may still be scheduled into (remaining and current
 * ones from their academic history), for the "preferred group" option.
 */
export async function fetchPreferenceCourses(token: string) {
  const history = await apiRequest<{
    currentCourses: CourseRef[];
    remainingCourses: CourseRef[];
  }>("/students/me/academic-history", { token });

  const byId = new Map<string, CourseRef>();
  for (const { courseId, courseCode, name } of [
    ...history.currentCourses,
    ...history.remainingCourses,
  ]) {
    byId.set(courseId, { courseId, courseCode, name });
  }
  return [...byId.values()].sort((a, b) =>
    a.courseCode.localeCompare(b.courseCode),
  );
}
