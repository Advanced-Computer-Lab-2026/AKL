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

/**
 * Exact email domain required for STUDENT accounts.
 * @type {string}
 */
const STUDENT_EMAIL_DOMAIN = 'student.guc.edu.eg';

/**
 * Exact email domain required for staff accounts (ADVISOR, COORDINATOR, ADMINISTRATOR).
 * @type {string}
 */
const STAFF_EMAIL_DOMAIN = 'guc.edu.eg';

module.exports = Object.freeze({
  DEFAULT_PAGE,
  DEFAULT_LIMIT,
  MAX_LIMIT,
  ACCESS_TOKEN_TTL,
  STUDENT_EMAIL_DOMAIN,
  STAFF_EMAIL_DOMAIN,
});
