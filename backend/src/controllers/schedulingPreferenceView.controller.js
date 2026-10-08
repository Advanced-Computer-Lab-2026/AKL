/**
 * @file schedulingPreferenceView.controller.js
 * @description HTTP handler for an advisor/coordinator viewing a student's
 * submitted scheduling preferences while building a draft schedule.
 */

const asyncHandler = require("../utils/asyncHandler");
const { getStudentPreferences } = require("../services/schedulingPreferenceView.service");

/** GET /api/students/:studentId/scheduling-preferences */
const getPreferences = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await getStudentPreferences(req.params.studentId) });
});

module.exports = { getPreferences };
