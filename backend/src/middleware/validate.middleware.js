/**
 * @file validate.middleware.js
 * @description Validates and normalizes req.body with a zod schema before the controller runs.
 */

const { z } = require("zod");
const AppError = require("../utils/AppError");

/**
 * Builds middleware that parses req.body with the given zod schema.
 * On success req.body is replaced with the parsed (trimmed/lowercased) value.
 * On failure it responds 400 with field-level errors in error.details.fieldErrors.
 *
 * @param {import("zod").ZodType} schema - The zod schema for the request body.
 * @returns {import("express").RequestHandler}
 */
const validate = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body ?? {});

  if (!result.success) {
    const { fieldErrors, formErrors } = z.flattenError(result.error);
    const message = [...formErrors, ...Object.values(fieldErrors).flat()].join(" ");
    return next(
      new AppError(message, 400, "VALIDATION_ERROR", { fieldErrors, formErrors }),
    );
  }

  req.body = result.data;
  return next();
};

module.exports = validate;
