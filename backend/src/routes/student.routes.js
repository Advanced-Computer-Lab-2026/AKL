/**
 * @file student.routes.js
 * @description Student endpoints, mounted at /api/students.
 */

const router = require("express").Router();
const { Role } = require("../models/enums");
const authenticate = require("../middleware/auth.middleware");
const requireRole = require("../middleware/role.middleware");
const validate = require("../middleware/validate.middleware");
const {
  accountStatusSchema,
  assignAdvisorSchema,
} = require("../validators/student.validator");
const {
  schedulingPreferencesSchema,
} = require("../validators/schedulingPreference.validator");
const {
  createRemovalRequestSchema,
  decideRemovalRequestSchema,
} = require("../validators/mandatoryRemoval.validator");
const {
  runProbationWarningsSchema,
} = require("../validators/probationWarning.validator");
const {
  coordinatorDashboardQuerySchema,
} = require("../validators/coordinatorDashboard.validator");
const studentController = require("../controllers/student.controller");
const studentCoursesController = require("../controllers/studentCourses.controller");
const academicHistoryController = require("../controllers/academicHistory.controller");
const schedulingPreferenceController = require("../controllers/schedulingPreference.controller");
const schedulingPreferenceViewController = require("../controllers/schedulingPreferenceView.controller");
const mandatoryCoursesController = require("../controllers/mandatoryCourses.controller");
const creditHoursController = require("../controllers/creditHours.controller");
const advisingSummaryController = require("../controllers/advisingSummary.controller");
const bachelorProjectController = require("../controllers/bachelorProject.controller");
const {
  setBachelorProjectSchema,
} = require("../validators/bachelorProject.validator");
const walletController = require("../controllers/wallet.controller");
const probationWarningController = require("../controllers/probationWarning.controller");
const coordinatorDashboardController = require("../controllers/coordinatorDashboard.controller");

const studentDashboardController = require("../controllers/studentDashboard.controller");

const staff = [Role.COORDINATOR, Role.ADMINISTRATOR];
const advisingStaff = [Role.ADVISOR, Role.COORDINATOR];

router.get(
  "/me/courses",
  authenticate,
  requireRole(Role.STUDENT),
  studentCoursesController.getMyCourses,
);

router.get(
  "/me/courses/:courseId",
  authenticate,
  requireRole(Role.STUDENT),
  studentCoursesController.getMyCourseDetails,
);

router.get(
  "/me/academic-history",
  authenticate,
  requireRole(Role.STUDENT),
  academicHistoryController.getMyAcademicHistory,
);

router.get(
  "/me/transcripts",
  authenticate,
  requireRole(Role.STUDENT),
  academicHistoryController.getMyTranscriptYears,
);

router.get(
  "/me/transcripts/:academicYear",
  authenticate,
  requireRole(Role.STUDENT),
  academicHistoryController.getMyTranscript,
);

router.get(
  "/me/transcripts/:academicYear/pdf",
  authenticate,
  requireRole(Role.STUDENT),
  academicHistoryController.downloadMyTranscript,
);

/**
 * GET /api/students/me/scheduling-preferences (Req 57): the logged-in ADVISING
 * student's saved preferences for the current term, the term's advising
 * deadline and whether submitting is still open, so the form can load them.
 * A normal student gets 403.
 */
router.get(
  "/me/scheduling-preferences",
  authenticate,
  requireRole(Role.STUDENT),
  schedulingPreferenceController.getMyPreferences,
);

/**
 * PUT /api/students/me/scheduling-preferences (Req 57): submit or update the
 * logged-in ADVISING student's scheduling preferences for the current term,
 * before the term's advising deadline. A normal student gets 403.
 */
router.put(
  "/me/scheduling-preferences",
  authenticate,
  requireRole(Role.STUDENT),
  validate(schedulingPreferencesSchema),
  schedulingPreferenceController.putMyPreferences,
);

/**
 * GET /api/students/me/wallet and /me/wallet/transactions (Req 46): the
 * logged-in ADVISING student's own balance and transaction history. Allowed:
 * advising students only, own wallet only (no :studentId route). Normal
 * students, advisors, coordinators and administrators get 403.
 */
router.get(
  "/me/wallet",
  authenticate,
  requireRole(Role.STUDENT),
  walletController.getMyWallet,
);

router.get(
  "/me/wallet/transactions",
  authenticate,
  requireRole(Role.STUDENT),
  walletController.getMyWalletTransactions,
);

/**
 * GET /api/students/me/term: the current term's teaching dates and deadlines, or null.
 * The dates are the same for everyone, so staff can read them too (No'ta shows
 * advisors and coordinators the advising deadline).
 */
router.get(
  "/me/term",
  authenticate,
  requireRole(Role.STUDENT, Role.ADVISOR, Role.COORDINATOR, Role.ADMINISTRATOR),
  studentDashboardController.getMyTerm,
);

/** GET /api/students/mandatory-removal-requests: a coordinator lists the current term's removal requests. */
router.get(
  "/mandatory-removal-requests",
  authenticate,
  requireRole(Role.COORDINATOR),
  mandatoryCoursesController.listRequests,
);

/**
 * POST /api/students/probation-warnings/run (Req 118): evaluates advising
 * students' consecutive probation semesters for the term and sends a warning
 * email to students remaining on probation for two consecutive semesters.
 */
router.post(
  "/probation-warnings/run",
  authenticate,
  requireRole(...staff),
  validate(runProbationWarningsSchema),
  probationWarningController.runProbationWarnings,
);

router.get(
  "/:studentId/academic-history",
  authenticate,
  requireRole(...advisingStaff),
  academicHistoryController.getStudentAcademicHistory,
);

router.get(
  "/:studentId/transcripts",
  authenticate,
  requireRole(...advisingStaff),
  academicHistoryController.getStudentTranscriptYears,
);

router.get(
  "/:studentId/transcripts/:academicYear",
  authenticate,
  requireRole(...advisingStaff),
  academicHistoryController.getStudentTranscript,
);

router.get(
  "/:studentId/transcripts/:academicYear/pdf",
  authenticate,
  requireRole(...advisingStaff),
  academicHistoryController.downloadStudentTranscript,
);

/**
 * GET /api/students/:studentId/scheduling-preferences: an advisor or
 * coordinator viewing an advising student's submitted scheduling preferences
 * for the current term, while creating or updating that student's draft
 * schedule. `preferences` is null when the student hasn't submitted any yet
 * (they can still receive a schedule) or there is no current term.
 */
router.get(
  "/:studentId/scheduling-preferences",
  authenticate,
  requireRole(...advisingStaff),
  schedulingPreferenceViewController.getPreferences,
);

/**
 * GET /api/students/:studentId/mandatory-courses (Req 45): an advising
 * student's failed and unattended courses as mandatory-course candidates.
 * Allowed: ADVISOR, COORDINATOR. Not students (no /me route) or administrators.
 */
router.get(
  "/:studentId/mandatory-courses",
  authenticate,
  requireRole(...advisingStaff),
  mandatoryCoursesController.getStudentMandatoryCourses,
);

/**
 * GET /api/students/:studentId/advising-summary (Req 59): an advising student's advising reason,
 * system-calculated credit-hour allowance (with how it was worked out), this term's schedule
 * status and bachelor-project eligibility (with what is missing). Read-only. Allowed: active
 * ADVISOR, COORDINATOR, ADMINISTRATOR. Errors: 400 INVALID_STUDENT_ID, 403, 404 STUDENT_NOT_FOUND.
 */
router.get(
  "/:studentId/advising-summary",
  authenticate,
  requireRole(Role.ADVISOR, Role.COORDINATOR, Role.ADMINISTRATOR),
  advisingSummaryController.getAdvisingSummary,
);

/**
 * Req 60: the bachelor project on an advising student's schedule.
 * GET  /api/students/:studentId/bachelor-project: the project (or null), eligibility with what is
 *   missing, the season options and whether it can change now.
 * PUT  /api/students/:studentId/bachelor-project { season: "WINTER" | "SPRING" }: add it, or change
 *   its season, for an eligible student while the schedule is a draft.
 * DELETE the same path: take it off (while a draft).
 * Allowed: active ADVISOR, COORDINATOR. Errors: 400 INVALID_STUDENT_ID / VALIDATION_ERROR, 403,
 * 404 STUDENT_NOT_FOUND / NO_BACHELOR_PROJECT, 409 NOT_ELIGIBLE / INVALID_WORKFLOW_STATE /
 * ADVISING_CLOSED.
 */
router.get(
  "/:studentId/bachelor-project",
  authenticate,
  requireRole(...advisingStaff),
  bachelorProjectController.getBachelorProject,
);
router.put(
  "/:studentId/bachelor-project",
  authenticate,
  requireRole(...advisingStaff),
  validate(setBachelorProjectSchema),
  bachelorProjectController.setBachelorProject,
);
router.delete(
  "/:studentId/bachelor-project",
  authenticate,
  requireRole(...advisingStaff),
  bachelorProjectController.removeBachelorProject,
);

/**
 * GET /api/students/:studentId/credit-hours: an advising student's allowed
 * and extra credit hours for the current term, shown while building their
 * draft schedule. Response: { success, data: { allowed (null for semesters
 * 1-2), extra, pendingExtra, maxHours, probation } }. Allowed: active ADVISOR,
 * COORDINATOR. Errors: 400 INVALID_STUDENT_ID, 403, 404 STUDENT_NOT_FOUND,
 * 404 NO_ACTIVE_TERM.
 */
router.get(
  "/:studentId/credit-hours",
  authenticate,
  requireRole(...advisingStaff),
  creditHoursController.getStudentCreditHours,
);

/**
 * GET /api/students/:studentId/course-eligibility: for each of the current
 * term's published offerings, whether this advising student may take it and,
 * if not, why (major, semester, season, offering group, already passed,
 * prerequisites). Same rules as saving a draft. Allowed: active ADVISOR,
 * COORDINATOR. Errors: 400 INVALID_STUDENT_ID, 403, 404 STUDENT_NOT_FOUND,
 * 404 NO_ACTIVE_TERM.
 */
router.get(
  "/:studentId/course-eligibility",
  authenticate,
  requireRole(...advisingStaff),
  creditHoursController.getStudentCourseEligibility,
);

/**
 * GET /api/students/:studentId/eligible-courses: the non-mandatory courses an advising student
 * may take this term (not passed, prerequisites met, offered this season, published).
 * Allowed: ADVISOR, COORDINATOR.
 */
router.get(
  "/:studentId/eligible-courses",
  authenticate,
  requireRole(...advisingStaff),
  mandatoryCoursesController.getStudentEligibleCourses,
);

/**
 * POST /api/students/:studentId/mandatory-courses/:courseId/removal-requests:
 * an advisor asks to remove a mandatory course, with a reason (makeup
 * eligibility, or deferral over 157 hours / for a restricted subject pair).
 * PATCH .../mandatory-courses/removal-requests/:requestId: a coordinator
 * approves or rejects it. Only an approved request removes the course.
 */
router.post(
  "/:studentId/mandatory-courses/:courseId/removal-requests",
  authenticate,
  requireRole(Role.ADVISOR),
  validate(createRemovalRequestSchema),
  mandatoryCoursesController.requestRemoval,
);
router.patch(
  "/:studentId/mandatory-courses/removal-requests/:requestId",
  authenticate,
  requireRole(Role.COORDINATOR),
  validate(decideRemovalRequestSchema),
  mandatoryCoursesController.decideRemoval,
);

/**
 * GET /api/students/pending-work-dashboard (Req 122): Coordinator pending-work dashboard
 * showing system-derived workflow statuses, blocking steps, and requests awaiting action,
 * grouped by student type, request type, and advisor.
 */
router.get(
  "/pending-work-dashboard",
  authenticate,
  requireRole(Role.COORDINATOR),
  validate(coordinatorDashboardQuerySchema, "query"),
  coordinatorDashboardController.getDashboard,
);

router.get(
  "/",
  authenticate,
  requireRole(...staff),
  studentController.listStudents,
);
// Every advisor, for the list's "assigned advisor" filter. Declared before
// "/:studentId" so "advisor-options" isn't read as a student id.
router.get(
  "/advisor-options",
  authenticate,
  requireRole(...staff),
  studentController.listAdvisorOptions,
);
router.get(
  "/:studentId",
  authenticate,
  requireRole(...staff),
  studentController.getStudent,
);
router.patch(
  "/:studentId/account-status",
  authenticate,
  requireRole(...staff),
  requireRole(Role.ADMINISTRATOR),
  validate(accountStatusSchema),
  studentController.setAccountStatus,
);

router.patch(
  "/:studentId/advisor",
  authenticate,
  requireRole(Role.COORDINATOR),
  validate(assignAdvisorSchema),
  studentController.assignAdvisor,
);

module.exports = router;
