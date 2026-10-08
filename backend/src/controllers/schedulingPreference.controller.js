/**
 * @file schedulingPreference.controller.js
 * @description HTTP handler for submitting/updating scheduling preferences (Req 57).
 */

const asyncHandler = require("../utils/asyncHandler");
const AppError = require("../utils/AppError");
const { StudentType } = require("../models/enums");
const { submitPreferences } = require("../services/schedulingPreference.service");

/**
 * PUT /api/students/me/scheduling-preferences
 * The student comes from the JWT; only ADVISING students have preferences to submit.
 */
const putMyPreferences = asyncHandler(async (req, res) => {
  if (req.user.studentProfile?.studentType !== StudentType.ADVISING) {
    throw new AppError(
      "Scheduling preferences are only available to advising students.",
      403,
      "FORBIDDEN",
    );
  }

  const data = await submitPreferences(req.user._id, req.body);
  res.json({ success: true, data });
});

module.exports = { putMyPreferences };
