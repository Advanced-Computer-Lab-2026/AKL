/**
 * @file common.js
 * @description zod building blocks shared by several validators.
 */

const { z } = require("zod");
const { DEFAULT_LIMIT, DEFAULT_PAGE, MAX_LIMIT } = require("../config/constants");

/** A 24-character hex MongoDB ObjectId, as a string. */
const objectId = (label) =>
  z
    .string({ error: `${label} is required` })
    .regex(/^[a-f\d]{24}$/i, { error: `${label} is not a valid ID` });

/**
 * ?page and ?limit of a paginated list. Like the other lists, bad values fall
 * back to the defaults instead of failing, and limit is capped at MAX_LIMIT.
 */
const paginationQuery = {
  page: z.coerce.number().int().min(1).catch(DEFAULT_PAGE),
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .transform((limit) => Math.min(limit, MAX_LIMIT))
    .catch(DEFAULT_LIMIT),
};

module.exports = { objectId, paginationQuery };
