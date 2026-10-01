/**
 * @file constants.js
 * @description Application-wide constant values used for pagination and authentication.
 */

/**
 * The default page number for paginated requests.
 * @type {number}
 */
const DEFAULT_PAGE = 1;

/**
 * The default number of items to return per page.
 * @type {number}
 */
const DEFAULT_LIMIT = 20;

/**
 * The maximum allowed number of items per page to prevent resource exhaustion.
 * @type {number}
 */
const MAX_LIMIT = 100;

/**
 * Time-to-live (TTL) for the JWT access tokens.
 * @type {string}
 */
const ACCESS_TOKEN_TTL = '15m';

module.exports = Object.freeze({
  DEFAULT_PAGE,
  DEFAULT_LIMIT,
  MAX_LIMIT,
  ACCESS_TOKEN_TTL,
});
