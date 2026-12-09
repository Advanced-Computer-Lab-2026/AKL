/**
 * @file assistant.routes.js
 * @description Routes for the AI assistant (`No'ta`), mounted at `/api/assistant`.
 */

const router = require("express").Router();
const authenticate = require("../middleware/auth.middleware");
const validate = require("../middleware/validate.middleware");
const { createAssistantRateLimiter } = require("../middleware/rateLimit.middleware");
const {
  assistantRequestSchema,
  assistantRestoreBackupSchema,
  assistantRevertSnapshotSchema,
  assistantToolConfirmSchema,
} = require("../validators/assistant.validator");
const assistantController = require("../controllers/assistant.controller");

const assistantLimiter = createAssistantRateLimiter();

/**
 * POST /api/assistant
 * Runs the 8-stage AI assistant pipeline (`{ sessionId, message }`) or returns
 * the stored session (`{ sessionId }`).
 */
router.post(
  "/",
  authenticate,
  assistantLimiter,
  validate(assistantRequestSchema),
  assistantController.handleAssistantPost,
);

/** GET /api/assistant/tools — lists the tools allowed for the signed-in user's role. */
router.get("/tools", authenticate, assistantController.handleGetTools);

/** POST /api/assistant/tool-confirmation — confirms or cancels a `danger: true` tool call. */
router.post(
  "/tool-confirmation",
  authenticate,
  assistantLimiter,
  validate(assistantToolConfirmSchema),
  assistantController.handleToolConfirmation,
);

/** POST /api/assistant/revert — restores a Stage 5 tool snapshot ("Revert changes"). */
router.post(
  "/revert",
  authenticate,
  assistantLimiter,
  validate(assistantRevertSnapshotSchema),
  assistantController.handleRevertSnapshot,
);

/** POST /api/assistant/restore-backup — restores chat from Stage 2 `chatBackup`. */
router.post(
  "/restore-backup",
  authenticate,
  validate(assistantRestoreBackupSchema),
  assistantController.handleRestoreBackup,
);

/** GET /api/assistant/:sessionId — convenience alias to read a session by ID. */
router.get("/:sessionId", authenticate, assistantController.handleGetSession);

module.exports = router;
