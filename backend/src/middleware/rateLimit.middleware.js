/**
 * @file rateLimit.middleware.js
 * @description Rate limiters for sensitive endpoints.
 */

const { rateLimit, ipKeyGenerator } = require("express-rate-limit");
const AppError = require("../utils/AppError");

const LOGIN_WINDOW_MINUTES = 5;
const LOGIN_MAX_ATTEMPTS = 10;
const ASSISTANT_WINDOW_MINUTES = 1;
const ASSISTANT_MAX_REQUESTS = 30;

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
          `Too many attempts. Try again in ${LOGIN_WINDOW_MINUTES} minutes.`,
          429,
          "TOO_MANY_ATTEMPTS",
        ),
      ),
  });

/**
 * Builds an assistant limiter keyed by authenticated user ID (falling back to IP)
 * to protect AI quota and prevent spam on `/api/assistant`.
 *
 * @param {{ windowMs?: number, limit?: number }} [options]
 * @returns {import("express").RequestHandler}
 */
const createAssistantRateLimiter = ({
  windowMs = ASSISTANT_WINDOW_MINUTES * 60 * 1000,
  limit = ASSISTANT_MAX_REQUESTS,
} = {}) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    keyGenerator: (req) =>
      req.user?._id
        ? `assistant:user:${req.user._id}`
        : `assistant:ip:${ipKeyGenerator(req.ip || "")}`,
    handler: (req, res, next) =>
      next(
        new AppError(
          "You are sending messages to No'ta too quickly. Please wait a moment and try again.",
          429,
          "ASSISTANT_RATE_LIMITED",
        ),
      ),
  });

module.exports = { createLoginRateLimiter, createAssistantRateLimiter };
