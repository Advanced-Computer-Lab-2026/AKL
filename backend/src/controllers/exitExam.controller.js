/**
 * @file exitExam.controller.js
 * @description HTTP handlers for exit-exam requests (Reqs 108, 109, 115).
 */

const asyncHandler = require("../utils/asyncHandler");
const service = require("../services/exitExam.service");

/** GET /api/exit-exams/mine (Req 115) */
const getMine = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await service.getMyExitExams(req.user) });
});

/** GET /api/exit-exams (Req 109) */
const list = asyncHandler(async (req, res) => {
  const { data, meta } = await service.listExitExamRequests(req.query);
  res.json({ success: true, data, meta });
});

/** GET /api/exit-exams/students/:studentId (Req 108) */
const getForStudent = asyncHandler(async (req, res) => {
  res.json({
    success: true,
    data: await service.getStudentExitExam(req.user, req.params.studentId),
  });
});

/** POST /api/exit-exams/students/:studentId (Req 108) */
const create = asyncHandler(async (req, res) => {
  res.status(201).json({
    success: true,
    data: await service.requestExitExam(
      req.user,
      req.params.studentId,
      req.body,
    ),
  });
});

/** POST /api/exit-exams/:id/decision (Req 109) */
const decide = asyncHandler(async (req, res) => {
  res.json({
    success: true,
    data: await service.decideExitExam(req.user, req.params.id, req.body),
  });
});

module.exports = { getMine, list, getForStudent, create, decide };
