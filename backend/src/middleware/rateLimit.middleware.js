/**
 * @file rateLimit.middleware.js
 * @description Rate limiters for sensitive endpoints.
 */

const { rateLimit } = require("express-rate-limit");
const AppError = require("../utils/AppError");

const LOGIN_WINDOW_MINUTES = 15;
const LOGIN_MAX_ATTEMPTS = 10;

/**
 * Builds a login limiter: 10 attempts per 15 minutes per client IP.
 * A factory so tests can get a fresh counter.
 *
 * @returns {import("express").RequestHandler}
 */
const createLoginRateLimiter = () =>
  rateLimit({
    windowMs: LOGIN_WINDOW_MINUTES * 60 * 1000,
    limit: LOGIN_MAX_ATTEMPTS,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: (req, res, next) =>
      next(
        new AppError(
          `Too many login attempts. Please try again in ${LOGIN_WINDOW_MINUTES} minutes.`,
          429,
          "TOO_MANY_ATTEMPTS",
        ),
      ),
  });

module.exports = { createLoginRateLimiter };
