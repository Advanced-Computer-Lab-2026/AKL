/**
 * @file validate.middleware.js
 * @description Validates and normalizes req.body (or req.query) with a zod schema before the controller runs.
 */

const { z } = require("zod");
const AppError = require("../utils/AppError");

/**
 * Builds middleware that parses a request part with the given zod schema.
 * On success the part is replaced with the parsed (trimmed/lowercased/coerced) value.
 * On failure it responds 400 with field-level errors in error.details.fieldErrors.
 *
 * @param {import("zod").ZodType} schema - The zod schema for the request part.
 * @param {"body"|"query"} [source="body"] - Which part of the request to validate.
 * @returns {import("express").RequestHandler}
 */
const validate =
  (schema, source = "body") =>
  (req, res, next) => {
    const result = schema.safeParse(req[source] ?? {});

    if (!result.success) {
      const { fieldErrors, formErrors } = z.flattenError(result.error);
      const message = [...formErrors, ...Object.values(fieldErrors).flat()].join(" ");
      return next(
        new AppError(message, 400, "VALIDATION_ERROR", { fieldErrors, formErrors }),
      );
    }

    // Express 5 defines req.query as a getter, so it can't be assigned directly.
    Object.defineProperty(req, source, {
      value: result.data,
      writable: true,
      configurable: true,
      enumerable: true,
    });
    return next();
  };

module.exports = validate;
