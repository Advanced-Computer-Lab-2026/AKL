/**
 * @file error.middleware.js
 * @description Centralized Express error response handling.
 */

const errorMiddleware = (error, req, res, next) => {
  if (error.type === "entity.parse.failed") {
    return res.status(400).json({
      success: false,
      error: { message: "Request body must be valid JSON.", code: "INVALID_JSON" },
    });
  }

  const statusCode = error.statusCode || 500;
  const code = error.code || "INTERNAL_SERVER_ERROR";

  if (statusCode >= 500) {
    console.error(error);
  }

  const body = {
    message:
      statusCode >= 500 ? "An unexpected error occurred." : error.message,
    code,
  };

  if (statusCode < 500 && error.details) {
    body.details = error.details;
  }

  res.status(statusCode).json({ success: false, error: body });
};

module.exports = errorMiddleware;
