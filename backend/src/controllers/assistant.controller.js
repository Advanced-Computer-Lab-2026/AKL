/**
 * @file assistant.controller.js
 * @description HTTP handlers for `/api/assistant`.
 */

const asyncHandler = require("../utils/asyncHandler");
const AppError = require("../utils/AppError");
const {
  confirmPendingToolCall,
  getSession,
  processAssistantRequest,
  restoreChatBackup,
  revertToolActionSnapshot,
} = require("../services/assistant.service");
const {
  GEMINI_FUNCTION_DECLARATIONS,
} = require("../services/assistantAgent.service");

const handleAssistantPost = asyncHandler(async (req, res) => {
  const abortController = new AbortController();
  const onClose = () => {
    if (!res.writableEnded) {
      abortController.abort();
    }
  };
  req.on("close", onClose);

  try {
    const result = await processAssistantRequest({
      user: req.user,
      sessionId: req.body.sessionId,
      message: req.body.message,
      context: req.body.context,
      signal: abortController.signal,
    });
    if (abortController.signal.aborted || res.writableEnded) {
      return;
    }
    return res.status(200).json({
      success: true,
      data: result,
    });
  } finally {
    req.off("close", onClose);
  }
});

const handleGetTools = asyncHandler(async (_req, res) => {
  return res.status(200).json({
    success: true,
    data: {
      tools: GEMINI_FUNCTION_DECLARATIONS,
    },
  });
});

const handleToolConfirmation = asyncHandler(async (req, res) => {
  const result = await confirmPendingToolCall({
    user: req.user,
    sessionId: req.body.sessionId,
    callId: req.body.callId,
    confirmed: req.body.confirmed,
  });
  return res.status(200).json({
    success: true,
    data: result,
  });
});

const handleRevertSnapshot = asyncHandler(async (req, res) => {
  const result = await revertToolActionSnapshot({
    user: req.user,
    sessionId: req.body.sessionId,
    snapshotId: req.body.snapshotId,
  });
  return res.status(200).json({
    success: true,
    data: result,
  });
});

const handleRestoreBackup = asyncHandler(async (req, res) => {
  const result = await restoreChatBackup({
    user: req.user,
    sessionId: req.body.sessionId,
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
  handleGetTools,
  handleToolConfirmation,
  handleRevertSnapshot,
  handleRestoreBackup,
  handleGetSession,
};
