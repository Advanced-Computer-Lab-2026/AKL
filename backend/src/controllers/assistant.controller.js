/**
 * @file assistant.controller.js
 * @description HTTP handlers for `/api/assistant`.
 */

const asyncHandler = require("../utils/asyncHandler");
const AppError = require("../utils/AppError");
const {
  getSession,
  processAssistantRequest,
} = require("../services/assistant.service");

const handleAssistantPost = asyncHandler(async (req, res) => {
  const result = await processAssistantRequest({
    user: req.user,
    sessionId: req.body.sessionId,
    message: req.body.message,
    context: req.body.context,
  });
  return res.status(200).json({
    success: true,
    data: result,
  });
});

const handleGetSession = asyncHandler(async (req, res) => {
  const sessionId = (req.params.sessionId || req.query.sessionId || "").trim();
  if (!sessionId) {
    throw new AppError("sessionId is required", 400, "VALIDATION_ERROR");
  }
  const result = await getSession({
    user: req.user,
    sessionId,
  });
  return res.status(200).json({
    success: true,
    data: result,
  });
});

module.exports = {
  handleAssistantPost,
  handleGetSession,
};
