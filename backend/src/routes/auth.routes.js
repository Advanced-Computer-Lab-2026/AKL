/**
 * @file auth.routes.js
 * @description Auth endpoints (Req 1): login and current user.
 */

const router = require("express").Router();
const authenticate = require("../middleware/auth.middleware");
const validate = require("../middleware/validate.middleware");
const { createLoginRateLimiter } = require("../middleware/rateLimit.middleware");
const {
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
} =require("../validators/auth.validator");
const authController = require("../controllers/auth.controller");

router.post(
  "/login",
  createLoginRateLimiter(),
  validate(loginSchema),
  authController.login,
);
router.post(
  "/forgot-password",
  createLoginRateLimiter(),
  validate(forgotPasswordSchema),
  authController.forgotPassword,
);
router.post(
  "/reset-password",
  createLoginRateLimiter(),
  validate(resetPasswordSchema),
  authController.resetPassword,
);
router.get("/me", authenticate, authController.me);

module.exports = router;
