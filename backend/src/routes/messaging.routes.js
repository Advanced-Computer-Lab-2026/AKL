/**
 * @file messaging.routes.js
 * @description Messaging, mounted at /api/messages (SchemaPlan.md section 10). Students and
 * advisors only; which chats a person can reach is decided in the service.
 */

const router = require("express").Router();
const authenticate = require("../middleware/auth.middleware");
const requireRole = require("../middleware/role.middleware");
const validate = require("../middleware/validate.middleware");
const asyncHandler = require("../utils/asyncHandler");
const { Role } = require("../models/enums");
const schemas = require("../validators/messaging.validator");
const controller = require("../controllers/messaging.controller");

router.use(asyncHandler(authenticate));
router.use(requireRole(Role.STUDENT, Role.ADVISOR, Role.COORDINATOR, Role.ADMINISTRATOR));

/** GET /conversations: the signed-in user's chats, most recent first. */
router.get("/conversations", asyncHandler(controller.conversations));
/** POST /conversations/advising: open the chat between a student and their advisor. */
router.post(
  "/conversations/advising",
  validate(schemas.openAdvisingSchema),
  asyncHandler(controller.openAdvising),
);
/** POST /conversations/session: open the group chat of a tutoring session. */
router.post(
  "/conversations/session",
  validate(schemas.openSessionSchema),
  asyncHandler(controller.openSession),
);
router.get(
  "/conversations/:conversationId/messages",
  validate(schemas.listMessagesQuery, "query"),
  asyncHandler(controller.messages),
);
router.post(
  "/conversations/:conversationId/messages",
  validate(schemas.sendMessageSchema),
  asyncHandler(controller.sendMessage),
);
router.post("/conversations/:conversationId/read", asyncHandler(controller.read));
/** POST .../leave: stop receiving messages, keep reading. DELETE: remove the chat for you. */
router.post("/conversations/:conversationId/leave", asyncHandler(controller.leave));
router.delete("/conversations/:conversationId", asyncHandler(controller.remove));

module.exports = router;
