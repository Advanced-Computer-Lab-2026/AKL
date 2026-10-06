/**
 * @file AppError.js
 * @description Application error with an HTTP status code for centralized handling.
 */

class AppError extends Error {
  constructor(message, statusCode, code) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.code = code;
  }
}

module.exports = AppError;
