/**
 * @file mandatoryCourses.controller.js
 * @description HTTP handler for an advising student's mandatory-course
 * candidates (Req 45). Advisors and coordinators only.
 */

const asyncHandler = require("../utils/asyncHandler");
const { getMandatoryCourses } = require("../services/mandatoryCourses.service");

/** GET /api/students/:studentId/mandatory-courses */
const getStudentMandatoryCourses = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await getMandatoryCourses(req.params.studentId) });
});

module.exports = { getStudentMandatoryCourses };
