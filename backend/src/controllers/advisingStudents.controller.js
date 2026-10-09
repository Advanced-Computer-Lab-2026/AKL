/**
 * @file advisingStudents.controller.js
 * @description HTTP handler for the advisors' list of advising students (Req 36).
 */

const asyncHandler = require("../utils/asyncHandler");
const {
  getAdvisingStudent: findAdvisingStudentDetails,
  listAdvisingStudents,
} = require("../services/advisingStudents.service");

/**
 * GET /api/advising-students?scope=mine|others&page=1&limit=10
 * "Mine" is decided from the JWT (req.user); no advisor id is accepted from the client.
 * Paginated list envelope: { success, data: [...], meta: { page, limit, total, ... } }.
 */
const getAdvisingStudents = asyncHandler(async (req, res) => {
  const { data, meta } = await listAdvisingStudents(req.user._id, req.query);
  res.json({ success: true, data, meta });
});

/**
 * GET /api/advising-students/:studentId (Req 39): any active advisor opens any
 * advising student. "Mine" comes from the JWT, never from the client.
 */
const getAdvisingStudent = asyncHandler(async (req, res) => {
  const data = await findAdvisingStudentDetails(req.user._id, req.params.studentId);
  res.json({ success: true, data });
});

module.exports = { getAdvisingStudent, getAdvisingStudents };
