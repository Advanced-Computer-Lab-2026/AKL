/**
 * @file auth.controller.js
 * @description HTTP handlers for the auth routes. Business logic lives in the services.
 */

const asyncHandler = require("../utils/asyncHandler");
const authService = require("../services/auth.service");
const { getUserProfile } = require("../services/userProfile.service");

/** POST /api/auth/login */
const login = asyncHandler(async (req, res) => {
  const { token, user } = await authService.login(req.body);
  res.json({ success: true, data: { token, user } });
});

/** GET /api/auth/me */
const me = asyncHandler(async (req, res) => {
  const user = await getUserProfile(req.user._id);
  res.json({ success: true, data: { user } });
});

/** POST /api/auth/forgot-password */
const forgotPassword = asyncHandler(async (req, res) => {
  await authService.requestPasswordReset(req.body.email);
  res.json({
    success: true,
    data: { message: "If the account exists, a code has been sent to your email." },
  });
});

/** POST /api/auth/reset-password */
const resetPassword = asyncHandler(async (req, res) => {
  await authService.resetPassword(req.body);
  res.json({ success: true, data: { message: "Password updated." } });
});

module.exports = { login, me, forgotPassword, resetPassword };
