/**
 * @file asyncHandler.js
 * @description Converts rejected async route handlers into Express errors.
 */

const asyncHandler = (handler) => (req, res, next) =>
  Promise.resolve(handler(req, res, next)).catch(next);

module.exports = asyncHandler;
