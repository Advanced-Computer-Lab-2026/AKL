/**
 * @file tutorApplication.routes.js
 * @description Peer tutoring requests, mounted at /api/tutor-applications (SchemaPlan.md section 9).
 * A student asks to tutor a course they passed; a Coordinator approves or rejects it with a reason.
 * Coordinators only: every other role gets 403.
 */

const router = require("express").Router();
const authenticate = require("../middleware/auth.middleware");
const requireRole = require("../middleware/role.middleware");
const validate = require("../middleware/validate.middleware");
const asyncHandler = require("../utils/asyncHandler");
const { Role } = require("../models/enums");
const schemas = require("../validators/peerTutoring.validator");
const controller = require("../controllers/peerTutoring.controller");

router.use(asyncHandler(authenticate));
router.use(requireRole(Role.COORDINATOR));

/** GET /?status=PENDING|APPROVED|REJECTED|ALL&q&page&limit: pending first by default. */
router.get("/", validate(schemas.applicationListQuerySchema, "query"), asyncHandler(controller.applications));

/** POST /:offerId/decision { decision: APPROVED|REJECTED, note } (a note is required to reject). */
router.post(
  "/:offerId/decision",
  validate(schemas.applicationDecisionSchema),
  asyncHandler(controller.decideApplication),
);

module.exports = router;
