/**
 * @file graduationPlan.controller.js
 * @description HTTP handlers for graduation plans (Reqs 103-107, 110-113).
 */

const asyncHandler = require("../utils/asyncHandler");
const {
  createPlan,
  getStudentPlan,
  listCandidates,
  updatePlan,
  submitPlan,
  deletePlan,
} = require("../services/graduationPlan.service");

/** GET /api/graduation-plans/candidates */
const getCandidates = asyncHandler(async (req, res) => {
  const { data, meta } = await listCandidates(req.user, req.query);
  res.json({ success: true, data, meta });
});

/** GET /api/graduation-plans/students/:studentId */
const getPlanForStudent = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await getStudentPlan(req.user, req.params.studentId) });
});

/** POST /api/graduation-plans/students/:studentId */
const createPlanForStudent = asyncHandler(async (req, res) => {
  res.status(201).json({
    success: true,
    data: await createPlan(req.user, req.params.studentId, req.body.assignments),
  });
});

/** PUT /api/graduation-plans/students/:studentId */
const updatePlanForStudent = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await updatePlan(req.user, req.params.studentId, req.body.assignments) });
});

/** POST /api/graduation-plans/students/:studentId/submit */
const submitPlanForStudent = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await submitPlan(req.user, req.params.studentId, req.body.assignments) });
});

/** DELETE /api/graduation-plans/students/:studentId */
const deletePlanForStudent = asyncHandler(async (req, res) => {
  await deletePlan(req.user, req.params.studentId);
  res.json({ success: true, data: null });
});

module.exports = {
  submitPlanForStudent,
  deletePlanForStudent, updatePlanForStudent, getCandidates, getPlanForStudent, createPlanForStudent };
