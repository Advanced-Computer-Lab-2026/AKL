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
 * Turns an access token into the active user it belongs to. Re-reads the user every time so a
 * deactivated account's live token stops working immediately (401 if the user is gone, 403 if
 * inactive). Shared by the HTTP middleware and the socket handshake.
 *
 * @param {string|null|undefined} token
 * @returns {Promise<object>} the lean user document.
 */
const userFromToken = async (token) => {
  if (!token) {
    throw new AppError("Sign in to continue.", 401, "UNAUTHENTICATED");
  }

  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret);
  } catch (error) {
    const message =
      error.name === "TokenExpiredError"
        ? "Session expired. Sign in again."
        : "Invalid session. Sign in again.";
    throw new AppError(message, 401, "INVALID_TOKEN");
  }

  if (typeof payload !== "object") {
    throw new AppError("Access token payload is invalid.", 401, "INVALID_TOKEN");
  }

  if (!payload.sub) {
    throw new AppError("Access token subject is missing.", 401, "INVALID_TOKEN");
  }

  if (!mongoose.isValidObjectId(payload.sub)) {
    throw new AppError(
      "Access token subject is not a valid ObjectId.",
      401,
      "INVALID_TOKEN",
    );
  }

  const user = await User.findById(payload.sub)
    .select("_id email fullName role isActive studentProfile")
    .lean();

  if (!user) {
    throw new AppError("Authenticated user was not found.", 401, "INVALID_TOKEN");
  }

  if (!user.isActive) {
    throw new AppError("Account is deactivated. Contact the administration.", 403, "ACCOUNT_INACTIVE");
  }

  return user;
};

/**
 * Requires a valid "Authorization: Bearer <token>" header and attaches the user to req.user.
 *
 * @type {import("express").RequestHandler}
 */
const authenticate = async (req, res, next) => {
  const authorization = req.get("Authorization");
  const token = authorization?.startsWith("Bearer ")
    ? authorization.slice(7)
    : null;

  try {
    req.user = await userFromToken(token);
    return next();
  } catch (error) {
    return next(error);
  }
};

module.exports = authenticate;
module.exports.authenticate = authenticate;
module.exports.userFromToken = userFromToken;
