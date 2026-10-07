/**
 * @file studentCourses.controller.js
 * @description HTTP handler for the student's registered courses (Req 32).
 */

const asyncHandler = require("../utils/asyncHandler");
const { getRegisteredCourses } = require("../services/studentCourses.service");

/**
 * GET /api/students/me/courses
 * The student comes from the JWT (req.user); no student id is accepted from the client.
 */
const getMyCourses = asyncHandler(async (req, res) => {
  const data = await getRegisteredCourses({
    studentId: req.user._id,
    studentType: req.user.studentProfile?.studentType,
  });
  res.json({ success: true, data });
});

module.exports = { getMyCourses };
