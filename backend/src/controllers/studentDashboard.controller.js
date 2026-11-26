/**
 * @file studentDashboard.controller.js
 * @description Read-only data for the signed-in student's own dashboard.
 */

const asyncHandler = require("../utils/asyncHandler");
const { getCurrentTermDates } = require("../services/term.service");

/** GET /api/students/me/term: `data` is null between terms. */
const getMyTerm = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await getCurrentTermDates() });
});

module.exports = { getMyTerm };
