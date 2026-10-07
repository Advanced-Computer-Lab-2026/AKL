/**
 * @file auth.service.js
 * @description Login business logic (Req 1).
 */

const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { User } = require("../models");
const env = require("../config/env");
const AppError = require("../utils/AppError");
const { isEmailAllowedForRole } = require("../utils/emailDomain");
const { getUserProfile } = require("./userProfile.service");

/**
 * bcrypt hash (cost 12) of a random throwaway string. Compared against when the
 * email doesn't exist, so "unknown email" takes as long as "wrong password"
 * and response timing doesn't reveal which accounts exist.
 */
const DUMMY_PASSWORD_HASH =
  "$2b$12$Bc7E1VtTQOQDExjcfDmtD.utvgKhon2H.GV5RYZo37CeJSHFpMLUG";

const invalidCredentials = () =>
  new AppError("Invalid email or password", 401, "INVALID_CREDENTIALS");

/**
 * Verifies credentials and issues an access token.
 *
 * @param {{ email: string, password: string }} credentials - Already validated and normalized.
 * @returns {Promise<{ token: string, user: Object }>}
 * @throws {AppError} 401 for bad credentials or a role/domain mismatch, 403 for inactive accounts.
 */
const login = async ({ email, password }) => {
  const user = await User.findOne({ email }).select("+passwordHash");

  if (!user) {
    await bcrypt.compare(password, DUMMY_PASSWORD_HASH);
    throw invalidCredentials();
  }

  const passwordMatches = await bcrypt.compare(password, user.passwordHash);
  if (!passwordMatches) {
    throw invalidCredentials();
  }

  if (!isEmailAllowedForRole(user.email, user.role)) {
    console.warn(
      `[auth] Login refused: email domain does not match role (user ${user._id}, role ${user.role})`,
    );
    throw invalidCredentials();
  }

  if (!user.isActive) {
    throw new AppError("Account is inactive", 403, "ACCOUNT_INACTIVE");
  }

  const token = jwt.sign(
    { sub: String(user._id), role: user.role },
    env.jwtSecret,
    { expiresIn: env.accessTokenTtl },
  );

  return { token, user: await getUserProfile(user._id) };
};

module.exports = { login };
