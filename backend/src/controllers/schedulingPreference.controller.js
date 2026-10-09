/**
 * @file schedulingPreference.controller.js
 * @description HTTP handlers for an advising student's own scheduling
 * preferences (Req 57): reading them back, and submitting/updating them.
 */

const asyncHandler = require("../utils/asyncHandler");
const AppError = require("../utils/AppError");
const { StudentType } = require("../models/enums");
const {
  getMyPreferences,
  submitPreferences,
} = require("../services/schedulingPreference.service");

/** Only ADVISING students have preferences to read or submit. */
const assertAdvisingStudent = (user) => {
  if (user.studentProfile?.studentType !== StudentType.ADVISING) {
    throw new AppError(
      "Scheduling preferences are only available to advising students.",
      403,
      "FORBIDDEN",
    );
  }
};

/**
 * GET /api/students/me/scheduling-preferences
 * The student's saved preferences for the current term, plus the term's
 * advising deadline and whether submitting is still open.
 */
const getMyPreferencesHandler = asyncHandler(async (req, res) => {
  assertAdvisingStudent(req.user);
  res.json({ success: true, data: await getMyPreferences(req.user._id) });
});

/**
 * PUT /api/students/me/scheduling-preferences
 * The student comes from the JWT.
 */
const putMyPreferences = asyncHandler(async (req, res) => {
  assertAdvisingStudent(req.user);
  const data = await submitPreferences(req.user._id, req.body);
  res.json({ success: true, data });
});

module.exports = { getMyPreferences: getMyPreferencesHandler, putMyPreferences };
