const { mongoose, ref, timestamps } = require("./modelUtils");

// SchemaPlan.md section 3.1: passwordResetOtps.
const passwordResetOtpSchema = new mongoose.Schema(
  {
    user: ref("User", true),
    otpHash: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    attempts: { type: Number, default: 0 },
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
