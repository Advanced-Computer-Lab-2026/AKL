/**
 * @file exitExam.routes.js
 * @description Exit-exam requests, mounted at /api/exit-exams (Reqs 108, 109, 115).
 */

const router = require("express").Router();
const authenticate = require("../middleware/auth.middleware");
const requireRole = require("../middleware/role.middleware");
const requireActiveAdvisor = require("../middleware/activeAdvisor.middleware");
const validate = require("../middleware/validate.middleware");
const { Role } = require("../models/enums");
const {
  decideExitExamSchema,
  exitExamListQuerySchema,
  requestExitExamSchema,
} = require("../validators/exitExam.validator");
const controller = require("../controllers/exitExam.controller");

/**
 * GET /api/exit-exams/mine (Req 115): the logged-in advising student's exit-exam requests, newest
 * first, with status and the coordinator's response. Allowed: STUDENT (advising); a normal student gets 403.
 */
router.get(
  "/mine",
  authenticate,
  requireRole(Role.STUDENT),
  controller.getMine,
);

/**
 * GET /api/exit-exams (Req 109): every exit-exam request, pending first. Query: q (student ID or
 * name, course code, advisor name), status (PENDING | APPROVED | REJECTED, several allowed), page,
 * limit. Allowed: COORDINATOR.
 */
router.get(
  "/",
  authenticate,
  requireRole(Role.COORDINATOR),
  validate(exitExamListQuerySchema, "query"),
  controller.list,
);

/**
 * GET /api/exit-exams/students/:studentId (Req 108): the advising student's remaining failed courses
 * (not being retaken this term), their latest exit-exam request, whether the signed-in advisor is
 * theirs, whether their plan is already submitted, and every request (newest first). Allowed:
 * ADVISOR (any, per Req 53), COORDINATOR (read only). Errors:
 * 404 STUDENT_NOT_FOUND; 409 NO_CURRENT_TERM.
 */
router.get(
  "/students/:studentId",
  authenticate,
  requireRole(Role.ADVISOR, Role.COORDINATOR),
  controller.getForStudent,
);

/**
 * POST /api/exit-exams/students/:studentId (Req 108): requests an exit exam for the student's one failed
 * course that can't be placed before graduation (other failed courses go in the plan). Body: { courseId, reason: NOT_OFFERED | NO_VALID_PLACEMENT | OTHER,
 * explanation }. Allowed: the student's active ADVISOR. Errors: 400 NO_FAILED_COURSE,
 * NOT_A_FAILED_COURSE; 403 STUDENT_NOT_ASSIGNED; 409
 * EXIT_EXAM_EXISTS (one pending or approved already), EXIT_EXAM_REJECTED_FOR_COURSE (this
 * course was rejected before), PLAN_LOCKED (plan submitted or accepted).
 */
router.post(
  "/students/:studentId",
  authenticate,
  requireRole(Role.ADVISOR),
  requireActiveAdvisor,
  validate(requestExitExamSchema),
  controller.create,
);

/**
 * POST /api/exit-exams/:id/decision (Req 109): approves or rejects a pending request. Body:
 * { outcome: APPROVED | REJECTED, note } (note required to reject). Approval takes the course out
 * of the student's draft plan. Allowed: COORDINATOR. Errors: 400 NOTE_REQUIRED; 404
 * EXIT_EXAM_NOT_FOUND; 409 EXIT_EXAM_NOT_PENDING.
 */
router.post(
  "/:id/decision",
  authenticate,
  requireRole(Role.COORDINATOR),
  validate(decideExitExamSchema),
  controller.decide,
);

module.exports = router;
