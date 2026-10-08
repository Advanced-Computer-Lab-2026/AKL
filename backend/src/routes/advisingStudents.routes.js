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
 * GET /api/advising-students (Req 36): every advising student, including
 * students assigned to other advisors. The logged-in advisor's own students
 * come first and are flagged `isMine`.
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
