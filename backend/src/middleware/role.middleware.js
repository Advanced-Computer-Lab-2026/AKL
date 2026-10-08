/**
 * @file role.middleware.js
 * @description Restricts a route to specific roles. Use after authenticate.
 */

const AppError = require("../utils/AppError");

/**
 * @example router.get("/students", authenticate, requireRole(Role.ADVISOR, Role.COORDINATOR), handler)
 *
 * @param {...string} roles - Allowed values from the Role enum.
 * @returns {import("express").RequestHandler}
 */
const requireRole =
  (...roles) =>
  (req, res, next) => {
    if (!req.user) {
      return next(
        new AppError("Sign in to continue.", 401, "UNAUTHENTICATED"),
      );
    }

    if (!roles.includes(req.user.role)) {
      return next(
        new AppError(
          `${req.user.role.charAt(0)}${req.user.role.slice(1).toLowerCase()} accounts can't do this.`,
          403,
          "FORBIDDEN",
        ),
      );
    }

    return next();
  };

module.exports = requireRole;
