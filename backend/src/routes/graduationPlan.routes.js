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
const {
  candidatesQuerySchema,
  createPlanSchema,
  decidePlanSchema,
  submittedPlansQuerySchema,
} = require("../validators/graduationPlan.validator");
const controller = require("../controllers/graduationPlan.controller");

/**
 * GET /api/graduation-plans/mine (Req 114): the logged-in advising student's
 * accepted graduation plan, or `plan: null` until the coordinator accepts one.
 * Allowed: STUDENT (advising); a normal student gets 403.
 */
router.get("/mine", authenticate, requireRole(Role.STUDENT), controller.getMyPlan);

/**
 * GET /api/graduation-plans/candidates: the advisor's own advising students who
 * may get a graduation plan (semester 9 and up), with the plan the advisor can see. Query: q (student ID, name or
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
 * GET /api/graduation-plans (Reqs 110-112): every submission of a graduation
 * plan (awaiting a decision, accepted or rejected), awaiting first. A student
 * can have several. Drafts stay private to their advisor. Query: q (part of a
 * student ID or of the advisor's name or GUC email), status (SUBMITTED |
 * ACCEPTED | REJECTED), advisor (id), submittedFrom / submittedTo (YYYY-MM-DD,
 * inclusive), page, limit. Allowed: COORDINATOR.
 */
router.get(
  "/",
  authenticate,
  requireRole(Role.COORDINATOR),
  validate(submittedPlansQuerySchema, "query"),
  controller.getSubmittedPlans,
);

/**
 * GET /api/graduation-plans/submissions/:submissionId (Req 113): one submission
 * as submitted, on the plan terms. Allowed: COORDINATOR. Errors: 404 PLAN_NOT_FOUND.
 */
router.get(
  "/submissions/:submissionId",
  authenticate,
  requireRole(Role.COORDINATOR),
  controller.getSubmission,
);

/**
 * POST /api/graduation-plans/submissions/:submissionId/decision (Req 113):
 * accepts or rejects a submission awaiting a decision. Body: { outcome:
 * ACCEPTED | REJECTED, note } (note required to reject). Acceptance makes the
 * plan read-only; rejection returns it to its advisor as a draft with the note.
 * Allowed: COORDINATOR. Errors: 400 VALIDATION_ERROR, NOTE_REQUIRED; 404
 * PLAN_NOT_FOUND; 409 PLAN_NOT_SUBMITTED.
 */
router.post(
  "/submissions/:submissionId/decision",
  authenticate,
  requireRole(Role.COORDINATOR),
  validate(decidePlanSchema),
  controller.decideSubmittedPlan,
);

/**
 * GET /api/graduation-plans/students/:studentId: one student's plan (or null),
 * the plan terms and every remaining course. An advisor sees only their own plans; a coordinator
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
 * draft for the three terms after the term in progress. Body: { assignments?: { courseId, season, academicYear }[] }. Allowed:
 * active ADVISOR. Errors: 400 NOT_ELIGIBLE_FOR_PLAN, COURSE_NOT_REMAINING,
 * COURSE_ASSIGNED_TWICE, TERM_NOT_IN_PLAN, CURRENT_TERM_FIXED, COURSE_NOT_OFFERED,
 * PREREQUISITES_NOT_MET, TERM_OVER_MAX_HOURS (a term above 34 h); 404 STUDENT_NOT_FOUND;
 * 409 PLAN_ALREADY_EXISTS, SCHEDULE_NOT_PROCESSED (this term's schedule isn't processed).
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
 * assignments of the advisor's own draft. Body: { assignments }. Allowed:
 * active ADVISOR. Errors: 404 PLAN_NOT_FOUND; 409 PLAN_NOT_EDITABLE,
 * SCHEDULE_NOT_PROCESSED; course errors as for POST.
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
 * POST /api/graduation-plans/students/:studentId/submit (Req 107): saves the
 * advisor's draft with these assignments and submits it to the coordinator.
 * Body: { assignments }. Allowed: active ADVISOR. Errors: 400 PLAN_INCOMPLETE
 * (a remaining course is unassigned) and the course errors as for POST;
 * 404 PLAN_NOT_FOUND; 409 PLAN_NOT_EDITABLE, SCHEDULE_NOT_PROCESSED.
 */
router.post(
  "/students/:studentId/submit",
  authenticate,
  requireRole(Role.ADVISOR),
  requireActiveAdvisor,
  validate(createPlanSchema),
  controller.submitPlanForStudent,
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
