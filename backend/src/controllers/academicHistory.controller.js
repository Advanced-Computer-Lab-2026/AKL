/**
 * @file academicHistory.controller.js
 * @description HTTP handlers for an advising student's academic history (Req 40).
 */

const asyncHandler = require("../utils/asyncHandler");
const AppError = require("../utils/AppError");
const { StudentType } = require("../models/enums");
const { getAcademicHistory } = require("../services/academicHistory.service");

/**
 * GET /api/students/me/academic-history
 * The student comes from the JWT; only ADVISING students have this page.
 */
const getMyAcademicHistory = asyncHandler(async (req, res) => {
  if (req.user.studentProfile?.studentType !== StudentType.ADVISING) {
    throw new AppError(
      "Academic history is only available to advising students.",
      403,
      "FORBIDDEN",
    );
  }
  res.json({ success: true, data: await getAcademicHistory(req.user._id) });
});

/**
 * GET /api/students/:studentId/academic-history
 * Advisors and coordinators may open any advising student.
 */
const getStudentAcademicHistory = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await getAcademicHistory(req.params.studentId) });
});

module.exports = { getMyAcademicHistory, getStudentAcademicHistory };
