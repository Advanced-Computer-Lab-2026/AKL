/**
 * @file assistant.routes.js
 * @description Routes for the AI assistant (`No'ta`), mounted at `/api/assistant`.
 */

const router = require("express").Router();
const authenticate = require("../middleware/auth.middleware");
const validate = require("../middleware/validate.middleware");
const { assistantRequestSchema } = require("../validators/assistant.validator");
const assistantController = require("../controllers/assistant.controller");

/**
 * POST /api/assistant
 * - `{ sessionId }`: returns the stored session JSON to construct chat messages.
 * - `{ sessionId, message }`: appends the user message, starts the AI pipeline,
 *   prunes stored history to <= 5 user and <= 5 AI messages (10 max), and returns JSON.
 */
router.post(
  "/",
  authenticate,
  validate(assistantRequestSchema),
  assistantController.handleAssistantPost,
);

/** GET /api/assistant/:sessionId — convenience alias to read a session by ID. */
router.get("/:sessionId", authenticate, assistantController.handleGetSession);

module.exports = router;
