/**
 * @file advisingStudents.routes.js
 * @description Advisor-only list of all advising students (Req 36).
 */

const router = require("express").Router();
const authenticate = require("../middleware/auth.middleware");
const requireRole = require("../middleware/role.middleware");
const requireActiveAdvisor = require("../middleware/activeAdvisor.middleware");
const validate = require("../middleware/validate.middleware");
const { Role } = require("../models/enums");
const { runDeadlineRemindersSchema } = require("../validators/advisingReminder.validator");
const advisingStudentsController = require("../controllers/advisingStudents.controller");
const advisingReminderController = require("../controllers/advisingReminder.controller");

/**
 * GET /api/advising-students (Reqs 36, 37, 52): ONE list of every advising
 * student, including other advisors' and unassigned students. The logged-in
 * advisor's own students come first. Query (all optional, combined with AND):
 *   q                    search by student ID, full name or GUC email
 *   advisor              "me", "unassigned" or an advisor id
 *   major                a Major value (CS, DMET)
 *   advisingReason       an AdvisingReason value
 *   scheduleStatus       an AdvisingWorkflowStatus value (no schedule = NOT_STARTED)
 *   pendingRequestType   a pending request type (none exist until requests do)
 *   page, limit          10 per page by default
 * Response: { success, data: [...rows], meta: { page, limit, total, totalPages,
 * search, filters, activeFilterCount, counts: { all, mine }, options, term } }.
 * `options` holds everything the filter dropdowns offer, read from the database
 * and the enums (advisors include removed ones, flagged `isRemoved`).
 *
 * CONTRACT for teammates' features:
 * - Reads `users` (role STUDENT, studentType ADVISING) and the CURRENT term's
 *   `schedules` (workflowStatus, blockingStep, statusUpdatedAt) only. No writes.
 * - The assigned advisor is the open studentProfile.advisorHistory entry
 *   (Req 14 assigns it). No schedule this term means NOT_STARTED.
 * - `blockingStep` is free text until SchemaPlan Q7 defines its values.
 * - Only ACTIVE advisors (advisorProfile.advisingStatus) may call it.
 */
router.get(
  "/",
  authenticate,
  requireRole(Role.ADVISOR),
  requireActiveAdvisor,
  advisingStudentsController.getAdvisingStudents,
);

/**
 * GET /api/advising-students/:studentId (Req 39): open one advising student's
 * advising details from the list. ANY active advisor may open ANY advising
 * student (their own, another advisor's or an unassigned one); it is view-only.
 * A normal student, or an unknown id, is a 404; a malformed id is a 400.
 * Response: { success, data } with the profile, advising reason, standing,
 * assigned advisor (`isMine`), this term's schedule status, derived blocking
 * step and last update. Reads `users` and the CURRENT term's `schedules` only.
 */
/**
 * POST /api/advising-students/deadline-reminders/run (Req 121): evaluates open
 * advising schedules before the advising deadline and dispatches deduplicated
 * reminder notifications to assigned Advisors and Coordinators.
 */
router.post(
  "/deadline-reminders/run",
  authenticate,
  requireRole(Role.COORDINATOR, Role.ADMINISTRATOR),
  validate(runDeadlineRemindersSchema),
  advisingReminderController.runDeadlineReminders,
);

router.get(
  "/:studentId",
  authenticate,
  requireRole(Role.ADVISOR),
  requireActiveAdvisor,
  advisingStudentsController.getAdvisingStudent,
);

module.exports = router;
