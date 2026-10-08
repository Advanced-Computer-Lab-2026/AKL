/**
 * @file auth.middleware.js
 * @description Verifies access tokens and attaches the active user to req.user.
 */

const jwt = require("jsonwebtoken");
const { mongoose } = require("../models/modelUtils");
const { User } = require("../models");
const env = require("../config/env");
const AppError = require("../utils/AppError");

/**
 * Requires a valid "Authorization: Bearer <token>" header.
 * Re-reads the user on every request so a deactivated account's live token
 * stops working immediately (401 if the user is gone, 403 if inactive).
 *
 * @type {import("express").RequestHandler}
 */
const authenticate = async (req, res, next) => {
  const authorization = req.get("Authorization");
  const token = authorization?.startsWith("Bearer ")
    ? authorization.slice(7)
    : null;

  if (!token) {
    return next(
      new AppError("Sign in to continue.", 401, "UNAUTHENTICATED"),
    );
  }

  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret);
  } catch (error) {
    const message =
      error.name === "TokenExpiredError"
        ? "Session expired. Sign in again."
        : "Invalid session. Sign in again.";
    return next(new AppError(message, 401, "INVALID_TOKEN"));
  }

  if (typeof payload !== "object") {
    return next(
      new AppError("Access token payload is invalid.", 401, "INVALID_TOKEN"),
    );
  }

  if (!payload.sub) {
    return next(
      new AppError("Access token subject is missing.", 401, "INVALID_TOKEN"),
    );
  }

  if (!mongoose.isValidObjectId(payload.sub)) {
    return next(
      new AppError(
        "Access token subject is not a valid ObjectId.",
        401,
        "INVALID_TOKEN",
      ),
    );
  }

  let user;
  try {
    user = await User.findById(payload.sub)
      .select("_id email fullName role isActive studentProfile")
      .lean();
  } catch (error) {
    return next(error);
  }

  if (!user) {
    return next(
      new AppError("Authenticated user was not found.", 401, "INVALID_TOKEN"),
    );
  }

  if (!user.isActive) {
    return next(new AppError("Account is deactivated. Contact the administration.", 403, "ACCOUNT_INACTIVE"));
  }

  req.user = user;
  return next();
};

module.exports = authenticate;
module.exports.authenticate = authenticate;
