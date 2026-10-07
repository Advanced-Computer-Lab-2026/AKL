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

module.exports = { login, me };
