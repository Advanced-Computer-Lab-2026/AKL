/**
 * @file advisingStudents.routes.js
 * @description Advisor-only list of all advising students (Req 36).
 */

const router = require("express").Router();
const authenticate = require("../middleware/auth.middleware");
const requireRole = require("../middleware/role.middleware");
const requireActiveAdvisor = require("../middleware/activeAdvisor.middleware");
const { Role } = require("../models/enums");
const advisingStudentsController = require("../controllers/advisingStudents.controller");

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

module.exports = router;
