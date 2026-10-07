/**
 * @file auth.routes.js
 * @description Auth endpoints (Req 1): login and current user.
 */

const router = require("express").Router();
const authenticate = require("../middleware/auth.middleware");
const validate = require("../middleware/validate.middleware");
const { createLoginRateLimiter } = require("../middleware/rateLimit.middleware");
const { loginSchema } = require("../validators/auth.validator");
const authController = require("../controllers/auth.controller");

router.post(
  "/login",
  createLoginRateLimiter(),
  validate(loginSchema),
  authController.login,
);
router.get("/me", authenticate, authController.me);

module.exports = router;
