import { ROLE_HOME, type Role } from "@/lib/auth-types";

/** Roles that can open any advising student's records. */
export const STUDENT_VIEWER_ROLES = ["ADVISOR", "COORDINATOR"] as const;
export type StudentViewerRole = (typeof STUDENT_VIEWER_ROLES)[number];

export function isStudentViewerRole(role: Role): role is StudentViewerRole {
  return (STUDENT_VIEWER_ROLES as readonly Role[]).includes(role);
}

/** A student's records page, as seen by staff: /advisor/students/:studentId/<page> */
export type StudentRecordPage =
  "academic-history" | "transcript" | "preferences" | "mandatory-courses";

/** Route pattern, for <Route path>. */
export function studentRecordRoute(
  role: StudentViewerRole,
  page: StudentRecordPage,
) {
  return `${ROLE_HOME[role]}/students/:studentId/${page}`;
}

/** Link to one student's records page. */
export function studentRecordPath(
  role: StudentViewerRole,
  page: StudentRecordPage,
  studentId: string,
) {
  return studentRecordRoute(role, page).replace(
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

/** Link to one student's academic history, the first records tab (#54). */
export function studentAcademicHistoryPath(
  role: StudentViewerRole,
  studentId: string,
) {
  return studentRecordPath(role, "academic-history", studentId);
}

/* The advising student's own pages */

export const MY_ACADEMIC_HISTORY_PATH = `${ROLE_HOME.STUDENT}/academic-history`;
export const MY_TRANSCRIPT_PATH = `${ROLE_HOME.STUDENT}/transcript`;
export const MY_PREFERENCES_PATH = `${ROLE_HOME.STUDENT}/preferences`;
export const MY_WALLET_PATH = `${ROLE_HOME.STUDENT}/wallet`;
