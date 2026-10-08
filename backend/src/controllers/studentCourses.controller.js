/**
 * @file studentCourses.controller.js
 * @description HTTP handlers for the student's registered courses (Req 32)
 * and a registered course's assigned slots (Req 33).
 */

const asyncHandler = require("../utils/asyncHandler");
const AppError = require("../utils/AppError");
const { getRegisteredCourses } = require("../services/studentCourses.service");
const { getCourseDetails } = require("../services/courseDetails.service");

/** A 24-character hex MongoDB ObjectId (stricter than mongoose.isValidObjectId). */
const OBJECT_ID_PATTERN = /^[a-f\d]{24}$/i;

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

/**
 * GET /api/students/me/courses/:courseId
 * The student comes from the JWT; :courseId is the Course ObjectId.
 */
const getMyCourseDetails = asyncHandler(async (req, res) => {
  const { courseId } = req.params;
  if (!OBJECT_ID_PATTERN.test(courseId)) {
    throw new AppError("Invalid course id.", 400, "INVALID_ID");
  }

  const data = await getCourseDetails({ studentId: req.user._id, courseId });
  res.json({ success: true, data });
});

module.exports = { getMyCourses, getMyCourseDetails };
