/**
 * @file auth.middleware.js
 * @description Verifies access tokens and attaches the active user to req.user.
 */

const jwt = require("jsonwebtoken");
const { User } = require("../models");
const env = require("../config/env");
const AppError = require("../utils/AppError");

const auth = async (req, res, next) => {
  const authorization = req.get("Authorization");
  const token = authorization?.startsWith("Bearer ")
    ? authorization.slice(7)
    : null;

  if (!token) {
    return next(new AppError("Authentication required.", 401, "UNAUTHENTICATED"));
  }

  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret);
  } catch {
    return next(new AppError("Invalid or expired access token.", 401, "INVALID_TOKEN"));
  }

  if (!payload.sub) {
    return next(new AppError("Access token subject is missing.", 401, "INVALID_TOKEN"));
  }

  const user = await User.findOne({ _id: payload.sub, isActive: true })
    .select("_id email fullName role isActive")
    .lean();

  if (!user) {
    return next(new AppError("Authenticated user was not found.", 401, "INVALID_TOKEN"));
  }

  req.user = user;
  return next();
};

module.exports = auth;
