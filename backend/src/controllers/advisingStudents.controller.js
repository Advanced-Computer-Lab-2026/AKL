/**
 * @file advisingStudents.controller.js
 * @description HTTP handler for the advisors' list of advising students (Req 36).
 */

const asyncHandler = require("../utils/asyncHandler");
const { listAdvisingStudents } = require("../services/advisingStudents.service");

/**
 * GET /api/advising-students?scope=mine|others&page=1&limit=10
 * "Mine" is decided from the JWT (req.user); no advisor id is accepted from the client.
 * Paginated list envelope: { success, data: [...], meta: { page, limit, total, ... } }.
 */
const getAdvisingStudents = asyncHandler(async (req, res) => {
  const { data, meta } = await listAdvisingStudents(req.user._id, req.query);
  res.json({ success: true, data, meta });
});

module.exports = { getAdvisingStudents };
