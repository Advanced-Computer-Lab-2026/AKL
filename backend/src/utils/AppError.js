/**
 * @file AppError.js
 * @description Application error with an HTTP status code for centralized handling.
 */

class AppError extends Error {
  /**
   * @param {string} message - Safe, user-facing message.
   * @param {number} statusCode - HTTP status code.
   * @param {string} [code] - Machine-readable error code.
   * @param {Object} [details] - Optional extra data (e.g. field-level validation errors).
   */
  constructor(message, statusCode, code, details) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

module.exports = AppError;
