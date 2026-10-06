/**
 * @file error.middleware.js
 * @description Centralized Express error response handling.
 */

const errorMiddleware = (error, req, res, next) => {
  const statusCode = error.statusCode || 500;
  const code = error.code || "INTERNAL_SERVER_ERROR";

  if (statusCode >= 500) {
    console.error(error);
  }

  res.status(statusCode).json({
    success: false,
    error: {
      message:
        statusCode >= 500 ? "An unexpected error occurred." : error.message,
      code,
    },
  });
};

module.exports = errorMiddleware;
