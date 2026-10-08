/**
 * @file auth.validator.js
 * @description Request body schemas for the auth routes.
 */

const { z } = require("zod");

/** Maximum accepted password length (bcrypt only uses the first 72 bytes anyway). */
const MAX_PASSWORD_LENGTH = 128;

/**
 * POST /api/auth/login body.
 * @type {import("zod").ZodType}
 */
const loginSchema = z.object({
  email: z
    .string({ error: "Email is required" })
    .trim()
    .toLowerCase()
    .pipe(z.email({ error: "Enter a valid email address" })),
  password: z
    .string({ error: "Password is required" })
    .min(1, { error: "Password is required" })
    .max(MAX_PASSWORD_LENGTH, {
      error: `Password must be at most ${MAX_PASSWORD_LENGTH} characters`,
    }),
});

const emailField = loginSchema.shape.email;

/** POST /api/auth/forgot-password body. */
const forgotPasswordSchema = z.object({ email: emailField });

/** POST /api/auth/reset-password body. */
const resetPasswordSchema = z.object({
  email: emailField,
  otp: z.string({ error: "OTP is required" }).regex(/^\d{6}$/, { error: "OTP must be 6 digits" }),
  newPassword: z
    .string({ error: "New password is required" })
    .min(8, { error: "Password must be at least 8 characters" })
    .max(MAX_PASSWORD_LENGTH, {
      error: `Password must be at most ${MAX_PASSWORD_LENGTH} characters`,
    }),
});

module.exports = { loginSchema, forgotPasswordSchema, resetPasswordSchema };
