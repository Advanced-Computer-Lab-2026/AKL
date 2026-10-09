/**
 * @file pendingRequests.js
 * @description Placeholder for the "pending-request type" filter on the
 * advisors' advising-students list (Req 52).
 *
 * There is no requests collection yet (it arrives in a later sprint; see
 * SchemaPlan.md, RelatedModel / Q7), so nothing here is invented: no request
 * types exist and no student has a pending request.
 *
 * WHEN REQUESTS EXIST, this is the only file that has to change:
 * 1. Fill PENDING_REQUEST_TYPES with the request-type values.
 * 2. Make getPendingRequestTypesByStudent query the requests collection (status
 *    pending, for the current term, grouped by student) and return
 *    Map<studentId, requestType[]>.
 * The list's filter, row field, dropdown options and column then work as is.
 */

/** Every request type a student can have pending. Empty until requests exist. */
const PENDING_REQUEST_TYPES = Object.freeze([]);

/**
 * The pending request types per student, for one term.
 *
 * @param {Array<import("mongoose").Types.ObjectId|string>} studentIds
 * @param {{ _id: unknown } | null} term - The current term, or null when there isn't one.
 * @returns {Promise<Map<string, string[]>>} studentId -> pending request types (none today).
 */
// eslint-disable-next-line no-unused-vars
const getPendingRequestTypesByStudent = async (studentIds, term) => new Map();

module.exports = { PENDING_REQUEST_TYPES, getPendingRequestTypesByStudent };
