/**
 * @file auth.service.js
 * @description Login business logic (Req 1).
 */

const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const { User, PasswordResetOtp } = require("../models");
const { sendMail } = require("./email.service");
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
  new AppError("Wrong email or password.", 401, "INVALID_CREDENTIALS");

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
    throw new AppError("Account is deactivated. Contact the administration.", 403, "ACCOUNT_INACTIVE");
  }

  const token = jwt.sign(
    { sub: String(user._id), role: user.role },
    env.jwtSecret,
    { expiresIn: env.accessTokenTtl },
  );

  return { token, user: await getUserProfile(user._id) };
};

const OTP_TTL_MINUTES = 10;
const OTP_MAX_ATTEMPTS = 5;

/**
 * Emails a one-time password to an active user. Silent for unknown, inactive or
 * wrong-domain emails so the response never reveals which accounts exist.
 *
 * @param {string} email - Already validated and normalized.
 * @returns {Promise<void>}
 */
const requestPasswordReset = async (email) => {
  if (!env.smtpHost || !env.smtpFrom) {
    throw new AppError(
      "Password reset email is unavailable right now.",
      503,
      "EMAIL_UNAVAILABLE",
    );
  }

  const user = await User.findOne({ email });
  if (!user || !user.isActive || !isEmailAllowedForRole(user.email, user.role)) return;

  const otp = String(crypto.randomInt(100000, 1000000));
  await PasswordResetOtp.deleteMany({ user: user._id });
  await PasswordResetOtp.create({
    user: user._id,
    otpHash: await bcrypt.hash(otp, 10),
    expiresAt: new Date(Date.now() + OTP_TTL_MINUTES * 60 * 1000),
  });
  await sendMail({
    user,
    subject: "Your password reset code",
    text: `Your one-time password is ${otp}. It expires in ${OTP_TTL_MINUTES} minutes.`,
    template: "PASSWORD_RESET_OTP",
  });
};

/**
 * Sets a new password if the OTP is valid.
 *
 * @param {{ email: string, otp: string, newPassword: string }} input - Already validated.
 * @throws {AppError} 400 INVALID_OTP (wrong code or unknown account), OTP_EXPIRED, OTP_ATTEMPTS_EXCEEDED.
 */
const resetPassword = async ({ email, otp, newPassword }) => {
  const wrong = (attemptsLeft) =>
    new AppError(
      attemptsLeft === undefined
        ? "Incorrect code."
        : `Incorrect code. ${attemptsLeft} ${attemptsLeft === 1 ? "attempt" : "attempts"} left.`,
      400,
      "INVALID_OTP",
    );

  const user = await User.findOne({ email }).select("+passwordHash");
  if (!user || !user.isActive) throw wrong();

  const record = await PasswordResetOtp.findOne({
    user: user._id,
    usedAt: null,
    expiresAt: { $gt: new Date() },
  }).sort({ createdAt: -1 });
  if (!record) {
    throw new AppError("Code expired or already used. Request a new one.", 400, "OTP_EXPIRED");
  }
  if (record.attempts >= OTP_MAX_ATTEMPTS) {
    throw new AppError("Too many wrong attempts. Request a new code.", 400, "OTP_ATTEMPTS_EXCEEDED");
  }

  record.attempts += 1;
  if (!(await bcrypt.compare(otp, record.otpHash))) {
    await record.save();
    throw wrong(OTP_MAX_ATTEMPTS - record.attempts);
  }

  record.usedAt = new Date();
  await record.save();
  user.passwordHash = await bcrypt.hash(newPassword, 12);
  await user.save();
};

module.exports = { login, requestPasswordReset, resetPassword };
