import { ROLE_HOME, type Role } from "@/lib/auth-types";

/** Roles that can open any advising student's records. */
export const STUDENT_VIEWER_ROLES = ["ADVISOR", "COORDINATOR"] as const;
export type StudentViewerRole = (typeof STUDENT_VIEWER_ROLES)[number];

export function isStudentViewerRole(role: Role): role is StudentViewerRole {
  return (STUDENT_VIEWER_ROLES as readonly Role[]).includes(role);
}

export const MY_ACADEMIC_HISTORY_PATH = `${ROLE_HOME.STUDENT}/academic-history`;

/** Route pattern, for <Route path>. */
export function studentAcademicHistoryRoute(role: StudentViewerRole) {
  return `${ROLE_HOME[role]}/students/:studentId/academic-history`;
}

/** Link to one student's history. */
export function studentAcademicHistoryPath(
  role: StudentViewerRole,
  studentId: string,
) {
  return studentAcademicHistoryRoute(role).replace(
    ":studentId",
    encodeURIComponent(studentId),
  );
}

/** Route pattern for an advising student's details (Req 39), for <Route path>. */
export const ADVISING_STUDENT_DETAILS_ROUTE = `${ROLE_HOME.ADVISOR}/students/:studentId`;

/** Link to one advising student's details. */
export function advisingStudentDetailsPath(studentId: string) {
  return ADVISING_STUDENT_DETAILS_ROUTE.replace(
    ":studentId",
    encodeURIComponent(studentId),
  );
}
