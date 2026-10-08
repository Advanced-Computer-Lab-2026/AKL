/**
 * @file advisingStudents.controller.js
 * @description HTTP handler for the advisors' list of advising students (Req 36).
 */

const asyncHandler = require("../utils/asyncHandler");
const { listAdvisingStudents } = require("../services/advisingStudents.service");

/**
 * GET /api/advising-students
 * "Mine" is decided from the JWT (req.user); no advisor id is accepted from the client.
 */
const getAdvisingStudents = asyncHandler(async (req, res) => {
  const data = await listAdvisingStudents(req.user._id);
  res.json({ success: true, data });
});

module.exports = { getAdvisingStudents };
