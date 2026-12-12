/**
 * @file roomReservation.routes.js
 * @description Room reservations, mounted at /api/room-reservations. Students ask for a room type
 * on a day and period; the coordinator gives them a room or rejects the request.
 */

const router = require("express").Router();
const authenticate = require("../middleware/auth.middleware");
const requireRole = require("../middleware/role.middleware");
const validate = require("../middleware/validate.middleware");
const { Role } = require("../models/enums");
const V = require("../validators/roomReservation.validator");
const controller = require("../controllers/roomReservation.controller");

/**
 * GET /api/room-reservations/availability?type= : the week's day-and-period grid for one room type,
 * showing where a request is possible. No capacity is sent. Allowed: STUDENT.
 */
router.get(
  "/availability",
  authenticate,
  requireRole(Role.STUDENT),
  validate(V.availabilityQuery, "query"),
  controller.availability,
);

/**
 * POST /api/room-reservations/requests : a student asks for a room type. Body: { roomType, day,
 * period, reason, note }. Errors: 409 PERIOD_PASSED, NOT_AVAILABLE, DUPLICATE_REQUEST, WEEKLY_LIMIT.
 * Allowed: STUDENT.
 */
router.post(
  "/requests",
  authenticate,
  requireRole(Role.STUDENT),
  validate(V.createRequestSchema),
  controller.create,
);

/**
 * GET /api/room-reservations/requests/mine?scope=week|all : the student's own requests and how many
 * of the week's 3 are used. Allowed: STUDENT.
 */
router.get(
  "/requests/mine",
  authenticate,
  requireRole(Role.STUDENT),
  validate(V.mineQuery, "query"),
  controller.mine,
);

/** POST /api/room-reservations/requests/:id/cancel : cancels a pending request. Allowed: STUDENT. */
router.post(
  "/requests/:id/cancel",
  authenticate,
  requireRole(Role.STUDENT),
  controller.cancel,
);

/**
 * GET /api/room-reservations/requests : every request, this week's by default, pending first.
 * Query: scope, status, roomType, day, reason, q, after, order, page, limit. Allowed: COORDINATOR.
 */
router.get(
  "/requests",
  authenticate,
  requireRole(Role.COORDINATOR),
  validate(V.listQuery, "query"),
  controller.list,
);

/** GET /api/room-reservations/requests/:id/rooms : the free rooms of the requested type. Allowed: COORDINATOR. */
router.get(
  "/requests/:id/rooms",
  authenticate,
  requireRole(Role.COORDINATOR),
  controller.rooms,
);

/**
 * POST /api/room-reservations/requests/:id/decision : approve with a room, or reject with a note.
 * Body: { outcome, roomId, note }. Allowed: COORDINATOR.
 */
router.post(
  "/requests/:id/decision",
  authenticate,
  requireRole(Role.COORDINATOR),
  validate(V.decisionSchema),
  controller.decide,
);

/** GET /api/room-reservations/board?type= : what is free and left in each period of the week. Allowed: COORDINATOR. */
router.get(
  "/board",
  authenticate,
  requireRole(Role.COORDINATOR),
  validate(V.boardQuery, "query"),
  controller.board,
);

module.exports = router;
