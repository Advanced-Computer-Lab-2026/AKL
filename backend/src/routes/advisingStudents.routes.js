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
 * GET /api/advising-students?scope=mine|others&page=1&limit=10&q= (Reqs 36, 37):
 * every advising student, one view at a time. "mine" (the default) is the
 * logged-in advisor's own students; "others" is everyone else, including
 * students assigned to other advisors and unassigned students. 10 per page by
 * default. `q` (Req 37) searches ALL advising students by student ID, full
 * name or GUC email; `counts` then reports the matches in each view.
 * Response: { success, data: [...rows], meta: { page, limit, total,
 * totalPages, scope, search, counts: { mine, others }, term } }.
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
