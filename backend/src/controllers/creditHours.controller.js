/**
 * @file creditHours.controller.js
 * @description HTTP handler for an advising student's credit-hour summary,
 * shown while an advisor or coordinator builds their draft schedule.
 */

const asyncHandler = require("../utils/asyncHandler");
const { getCreditHours } = require("../services/creditHours.service");

/** GET /api/students/:studentId/credit-hours */
const getStudentCreditHours = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await getCreditHours(req.user, req.params.studentId) });
});

module.exports = { getStudentCreditHours };
