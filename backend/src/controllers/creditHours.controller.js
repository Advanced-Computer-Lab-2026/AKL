/**
 * @file creditHours.controller.js
 * @description HTTP handlers for what the draft-schedule editor shows about an
 * advising student: their credit-hour summary and which courses they may take.
 */

const asyncHandler = require("../utils/asyncHandler");
const { getCreditHours } = require("../services/creditHours.service");
const { getCourseEligibility } = require("../services/courseEligibility.service");

/** GET /api/students/:studentId/credit-hours */
const getStudentCreditHours = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await getCreditHours(req.user, req.params.studentId) });
});

/** GET /api/students/:studentId/course-eligibility */
const getStudentCourseEligibility = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await getCourseEligibility(req.user, req.params.studentId) });
});

module.exports = { getStudentCreditHours, getStudentCourseEligibility };
