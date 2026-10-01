/**
 * @file PasswordResetOtp.model.js
 * @description Mongoose model for PasswordResetOtp entities, managing one-time passwords for account recovery.
 */

const { mongoose, ref, timestamps } = require("./modelUtils");

// SchemaPlan.md section 3.1: passwordResetOtps.
/**
 * Mongoose schema for PasswordResetOtp entities.
 * @type {mongoose.Schema}
 */
const passwordResetOtpSchema = new mongoose.Schema(
  {
    /**
     * Reference to the User requesting the password reset.
     * @type {mongoose.Types.ObjectId}
     */
    user: ref("User", true),
    /**
     * Hashed version of the OTP code.
     * @type {String}
     */
    otpHash: { type: String, required: true },
    /**
     * The timestamp when the OTP expires.
     * @type {Date}
     */
    expiresAt: { type: Date, required: true },
    /**
     * Number of times the OTP has been attempted.
     * @type {Number}
     */
    attempts: { type: Number, default: 0 },
    /**
     * The timestamp when the OTP was used.
     * @type {Date}
     */
    usedAt: Date,
  },
  timestamps,
);

passwordResetOtpSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
passwordResetOtpSchema.index({ user: 1, createdAt: -1 });

module.exports = mongoose.model(
  "PasswordResetOtp",
  passwordResetOtpSchema,
  "passwordResetOtps",
);
