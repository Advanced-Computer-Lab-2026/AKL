import { ROLE_HOME, type Role } from "@/lib/auth-types";

/** Roles that can open any advising student's records. */
export const STUDENT_VIEWER_ROLES = ["ADVISOR", "COORDINATOR"] as const;
export type StudentViewerRole = (typeof STUDENT_VIEWER_ROLES)[number];

export function isStudentViewerRole(role: Role): role is StudentViewerRole {
  return (STUDENT_VIEWER_ROLES as readonly Role[]).includes(role);
}

/** A student's records page, as seen by staff: /advisor/students/:studentId/<page> */
export type StudentRecordPage =
  | "academic-history"
  | "transcript"
  | "preferences"
  | "mandatory-courses"
  | "exit-exam"
  | "extra-hours";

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

/** The advisor's list of students who may get a graduation plan (Req 103). */
export const GRADUATION_PLANS_PATH = `${ROLE_HOME.ADVISOR}/graduation-plans`;

/** One student's graduation plan editor (Reqs 103, 104, 106). */
export const GRADUATION_PLAN_EDITOR_ROUTE = `${GRADUATION_PLANS_PATH}/:studentId`;

export function graduationPlanEditorPath(studentId: string) {
  return GRADUATION_PLAN_EDITOR_ROUTE.replace(
    ":studentId",
    encodeURIComponent(studentId),
  );
}

/** The coordinator's submitted graduation plans (Reqs 110-112). */
export const COORDINATOR_GRADUATION_PLANS_PATH = `${ROLE_HOME.COORDINATOR}/graduation-plans`;
/** The coordinator's exit-exam requests (Req 109). */
export const COORDINATOR_EXIT_EXAMS_PATH = `${ROLE_HOME.COORDINATOR}/exit-exams`;
/** A student's room reservations (a room type, a day and a period, decided by the coordinator). */
export const MY_ROOM_RESERVATION_PATH = `${ROLE_HOME.STUDENT}/reserve-room`;
/** The coordinator's room requests, and the board of what is left. */
export const COORDINATOR_ROOM_REQUESTS_PATH = `${ROLE_HOME.COORDINATOR}/room-requests`;
export const COORDINATOR_ROOM_BOARD_PATH = `${COORDINATOR_ROOM_REQUESTS_PATH}/board`;
export const COORDINATOR_SCHEDULE_HISTORY_PATH = `${ROLE_HOME.COORDINATOR}/schedule-history`;
export const COORDINATOR_FINANCE_PATH = `${ROLE_HOME.COORDINATOR}/finance`;
export const COORDINATOR_EXTRA_HOURS_FINANCIAL_RECORDS_PATH = `${COORDINATOR_FINANCE_PATH}/extra-hours-financial-records`;
export const COORDINATOR_EXTRA_HOURS_CHARGES_REQUESTS_PATH = `${COORDINATOR_FINANCE_PATH}/charges-requests`;
export const ADMIN_SCHEDULES_PATH = `${ROLE_HOME.ADMINISTRATOR}/schedules`;
export const ADMIN_SCHEDULE_HISTORY_PATH = `${ADMIN_SCHEDULES_PATH}/history`;
export const ADMIN_FINANCE_PATH = `${ROLE_HOME.ADMINISTRATOR}/finance`;
export const ADMIN_EXTRA_HOURS_FINANCIAL_RECORDS_PATH = `${ADMIN_FINANCE_PATH}/extra-hours-financial-records`;
export const ADMIN_EXTRA_HOURS_CHARGES_REQUESTS_PATH = `${ADMIN_FINANCE_PATH}/charges-requests`;

/** One submission of a plan, for the coordinator to review and decide (Req 113). */
export const GRADUATION_PLAN_REVIEW_ROUTE = `${COORDINATOR_GRADUATION_PLANS_PATH}/:submissionId`;

export function graduationPlanReviewPath(submissionId: string) {
  return GRADUATION_PLAN_REVIEW_ROUTE.replace(
    ":submissionId",
    encodeURIComponent(submissionId),
  );
}

/** The Advisor's and Coordinator's slot-change requests (Reqs 43-48); a request opens under it. */
export function slotChangesPath(role: StudentViewerRole) {
  return `${ROLE_HOME[role]}/slot-changes`;
}

/** Route pattern for one slot-change request, for <Route path>. */
export function slotChangeRequestRoute(role: StudentViewerRole) {
  return `${slotChangesPath(role)}/:requestId`;
}

/** Link to one slot-change request. */
export function slotChangeRequestPath(
  role: StudentViewerRole,
  requestId: string,
) {
  return slotChangeRequestRoute(role).replace(
    ":requestId",
    encodeURIComponent(requestId),
  );
}

/** Link to one advising student's details. */
export function advisingStudentDetailsPath(studentId: string) {
  return ADVISING_STUDENT_DETAILS_ROUTE.replace(
    ":studentId",
    encodeURIComponent(studentId),
  );
}

/** Route pattern for an advisor's extra-hours request (#83), for <Route path>. */
export const EXTRA_HOURS_REQUEST_ROUTE = `${ADVISING_STUDENT_DETAILS_ROUTE}/extra-hours/new`;

/** Link to the extra-hours request page for one advising student. */
export function extraHoursRequestPath(studentId: string) {
  return EXTRA_HOURS_REQUEST_ROUTE.replace(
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
/** An advising student's accepted graduation plan (Req 114). */
export const MY_GRADUATION_PLAN_PATH = `${ROLE_HOME.STUDENT}/graduation-plan`;
export const MY_PREFERENCES_PATH = `${ROLE_HOME.STUDENT}/preferences`;
/** An advising student's money: the wallet tab (#89) is the root. */
export const MY_FINANCIALS_PATH = `${ROLE_HOME.STUDENT}/financials`;
/** The financials tab with the student's approved extra-hours requests (#88). */
export const MY_EXTRA_HOURS_PATH = `${MY_FINANCIALS_PATH}/extra-hours`;/** Where the wallet used to be; it redirects to the financials page. */
export const OLD_WALLET_PATH = `${ROLE_HOME.STUDENT}/wallet`;

/** A normal student's whole-schedule swap options (Req 34). */
export const MY_SWITCH_GROUPS_PATH = `${ROLE_HOME.STUDENT}/switch-groups`;

/** The tabs of an advising student's records, for advisors and coordinators. */
export const STUDENT_RECORD_PAGES: readonly StudentRecordPage[] = [
  "academic-history",
  "transcript",
  "mandatory-courses",
  "exit-exam",
  "preferences",
  "extra-hours",
];

/** Where a staff role lists students (the administrator's list is under users). */
export function studentListPath(role: Role) {
  return role === "ADMINISTRATOR"
    ? "/admin/students"
    : `${ROLE_HOME[role]}/students`;
}

/**
 * One student's pages as staff see them: the details tab is the root, the
 * schedule tab sits under it, and the records tabs are in `studentRecordPath`.
 */
export function studentPagePath(
  role: Role,
  studentId: string,
  page?: "schedule" | "schedule-history",
) {
  const root = `${studentListPath(role)}/${encodeURIComponent(studentId)}`;
  return page ? `${root}/${page}` : root;
}

/** Peer tutoring, for students: tutors, sessions, their own teaching and study partners. */
export const PEER_TUTORING_PATH = `${ROLE_HOME.STUDENT}/peer-tutoring`;
export const PEER_SESSIONS_PATH = `${PEER_TUTORING_PATH}/sessions`;
export const PEER_TEACHING_PATH = `${PEER_TUTORING_PATH}/teaching`;
export const PEER_PARTNERS_PATH = `${PEER_TUTORING_PATH}/partners`;
/** One tutor offer: the tutor, their ratings and their upcoming sessions. */
export const PEER_TUTOR_ROUTE = `${PEER_TUTORING_PATH}/tutors/:offerId`;
/** One peer tutoring session. */
export const PEER_SESSION_ROUTE = `${PEER_SESSIONS_PATH}/:sessionId`;
/** The Coordinator's list of students' requests to tutor a course. */
export const COORDINATOR_TUTOR_REQUESTS_PATH = `${ROLE_HOME.COORDINATOR}/tutor-requests`;

/** Messages, for students and advisors: advisor chats and tutoring session chats. */
export const MESSAGES_PATH = "/messages";
export const MESSAGES_ROUTE = `${MESSAGES_PATH}/:conversationId?`;

export function messagePath(conversationId: string) {
  return `${MESSAGES_PATH}/${encodeURIComponent(conversationId)}`;
}

/** Opens (creating if needed) the group chat of a tutoring session. */
export function sessionChatPath(sessionId: string) {
  return `${MESSAGES_PATH}?session=${encodeURIComponent(sessionId)}`;
}

/** Opens the advisor chat: a student's own advisor, or an advisor's student. */
export function advisorChatPath(studentId?: string) {
  return studentId ? `${MESSAGES_PATH}?student=${encodeURIComponent(studentId)}` : `${MESSAGES_PATH}?advisor=1`;
}

export function peerTutorPath(offerId: string) {
  return PEER_TUTOR_ROUTE.replace(":offerId", encodeURIComponent(offerId));
}

export function peerSessionPath(sessionId: string) {
  return PEER_SESSION_ROUTE.replace(":sessionId", encodeURIComponent(sessionId));
}
