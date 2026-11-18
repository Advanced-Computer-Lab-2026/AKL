/**
 * @file slotChange.routes.js
 * @description Staff endpoints for advising students' slot-change requests (Reqs 43-48), mounted at
 * /api/slot-change-requests. An Advisor sees only the requests of the students they currently
 * advise; a Coordinator sees all. Administrators and students get 403 (students use their own
 * request endpoints, Reqs 40-42).
 */

const router = require("express").Router();
const authenticate = require("../middleware/auth.middleware");
const requireRole = require("../middleware/role.middleware");
const validate = require("../middleware/validate.middleware");
const asyncHandler = require("../utils/asyncHandler");
const { Role } = require("../models/enums");
const { listQuerySchema, decisionSchema } = require("../validators/slotChange.validator");
const controller = require("../controllers/slotChange.controller");

router.use(asyncHandler(authenticate));
router.use(requireRole(Role.ADVISOR, Role.COORDINATOR));

/**
 * GET /api/slot-change-requests (Reqs 43-45). Query, all optional and combined with AND:
 *   q          student ID (64-12345), name or course code
 *   status     PENDING | APPROVED | REJECTED | WITHDRAWN
 *   advisor    an advisor's id (the student's current advisor)
 *   course     a course id
 *   from, to   submission date bounds (a day or a full ISO date-time)
 *   page, limit
 * Response: { success, data: [rows], meta: { page, limit, total, totalPages, term,
 * counts: { all, pending }, options: { courses } } }. Pending requests come first.
 */
router.get("/", validate(listQuerySchema, "query"), asyncHandler(controller.list));

/** GET /api/slot-change-requests/:requestId (Reqs 46-47): the request and, while pending, the comparison. */
router.get("/:requestId", asyncHandler(controller.detail));

/**
 * POST /api/slot-change-requests/:requestId/decision (Req 48). Body: { decision: "APPROVED" |
 * "REJECTED", replacementSlotId (required to approve), note? }. Errors: 404 REQUEST_NOT_FOUND,
 * 409 REQUEST_ALREADY_DECIDED, SLOT_FULL, SLOT_CLASH, SLOT_CHANGE_CLOSED, SLOT_NOT_IN_SCHEDULE.
 */
router.post("/:requestId/decision", validate(decisionSchema), asyncHandler(controller.decide));

module.exports = router;
