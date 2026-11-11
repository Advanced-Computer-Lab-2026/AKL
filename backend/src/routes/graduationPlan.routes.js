/**
 * @file graduationPlan.routes.js
 * @description Graduation plans, mounted at /api/graduation-plans.
 */

const router = require("express").Router();
const authenticate = require("../middleware/auth.middleware");
const requireRole = require("../middleware/role.middleware");
const requireActiveAdvisor = require("../middleware/activeAdvisor.middleware");
const validate = require("../middleware/validate.middleware");
const { Role } = require("../models/enums");
const { candidatesQuerySchema, createPlanSchema } = require("../validators/graduationPlan.validator");
const controller = require("../controllers/graduationPlan.controller");

/**
 * GET /api/graduation-plans/candidates: the advising students who may get a
 * graduation plan (semester 9 and up), each with a readiness check for their
 * last term and the plan the advisor can see. Query: q (student ID, name or
 * GUC email), page, limit. Allowed: active ADVISOR.
 */
router.get(
  "/candidates",
  authenticate,
  requireRole(Role.ADVISOR),
  requireActiveAdvisor,
  validate(candidatesQuerySchema, "query"),
  controller.getCandidates,
);

/**
 * GET /api/graduation-plans/students/:studentId: one student's plan (or null)
 * and the readiness check. An advisor sees only their own plans; a coordinator
 * only submitted ones. Allowed: ADVISOR, COORDINATOR.
 */
router.get(
  "/students/:studentId",
  authenticate,
  requireRole(Role.ADVISOR, Role.COORDINATOR),
  controller.getPlanForStudent,
);

/**
 * POST /api/graduation-plans/students/:studentId (Req 103): creates a private
 * draft for the student's next term. Body: { courseIds?: string[] }. Allowed:
 * active ADVISOR. Errors: 400 NOT_ELIGIBLE_FOR_PLAN, COURSE_NOT_REMAINING,
 * COURSE_CANNOT_BE_PLACED; 404 STUDENT_NOT_FOUND; 409 PLAN_ALREADY_EXISTS.
 */
router.post(
  "/students/:studentId",
  authenticate,
  requireRole(Role.ADVISOR),
  requireActiveAdvisor,
  validate(createPlanSchema),
  controller.createPlanForStudent,
);

/**
 * PUT /api/graduation-plans/students/:studentId (Reqs 104, 106): replaces the
 * courses of the advisor's own draft. Body: { courseIds: string[] }. Allowed:
 * active ADVISOR. Errors: 404 PLAN_NOT_FOUND; 409 PLAN_NOT_EDITABLE; course
 * errors as for POST.
 */
router.put(
  "/students/:studentId",
  authenticate,
  requireRole(Role.ADVISOR),
  requireActiveAdvisor,
  validate(createPlanSchema),
  controller.updatePlanForStudent,
);

/**
 * DELETE /api/graduation-plans/students/:studentId (Req 105): deletes the
 * advisor's own draft. Allowed: active ADVISOR. Errors: 403 STUDENT_NOT_ASSIGNED;
 * 404 PLAN_NOT_FOUND; 409 PLAN_NOT_DELETABLE (submitted).
 */
router.delete(
  "/students/:studentId",
  authenticate,
  requireRole(Role.ADVISOR),
  requireActiveAdvisor,
  controller.deletePlanForStudent,
);

module.exports = router;
