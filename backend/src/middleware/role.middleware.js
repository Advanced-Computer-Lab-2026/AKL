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
        new AppError("Authentication required.", 401, "UNAUTHENTICATED"),
      );
    }

    if (!roles.includes(req.user.role)) {
      return next(
        new AppError(
          "You do not have permission to access this resource.",
          403,
          "FORBIDDEN",
        ),
      );
    }

    return next();
  };

module.exports = requireRole;
