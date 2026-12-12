/**
 * @file roomReservation.controller.js
 * @description HTTP handlers for room reservations.
 */

const asyncHandler = require("../utils/asyncHandler");
const service = require("../services/roomReservation.service");

/** GET /api/room-reservations/availability?type= */
const availability = asyncHandler(async (req, res) => {
  res.json({
    success: true,
    data: await service.getAvailability(req.user, req.query.type),
  });
});

/** POST /api/room-reservations/requests */
const create = asyncHandler(async (req, res) => {
  res.status(201).json({
    success: true,
    data: await service.createRequest(req.user, req.body),
  });
});

/** GET /api/room-reservations/requests/mine */
const mine = asyncHandler(async (req, res) => {
  res.json({
    success: true,
    data: await service.getMyRequests(req.user, req.query),
  });
});

/** POST /api/room-reservations/requests/:id/cancel */
const cancel = asyncHandler(async (req, res) => {
  res.json({
    success: true,
    data: await service.cancelRequest(req.user, req.params.id),
  });
});

/** GET /api/room-reservations/requests */
const list = asyncHandler(async (req, res) => {
  const { data, meta } = await service.listRequests(req.query);
  res.json({ success: true, data, meta });
});

/** GET /api/room-reservations/requests/:id/rooms */
const rooms = asyncHandler(async (req, res) => {
  res.json({
    success: true,
    data: await service.getRoomsForRequest(req.params.id),
  });
});

/** POST /api/room-reservations/requests/:id/decision */
const decide = asyncHandler(async (req, res) => {
  res.json({
    success: true,
    data: await service.decideRequest(req.user, req.params.id, req.body),
  });
});

/** GET /api/room-reservations/board?type= */
const board = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await service.getBoard(req.query.type) });
});

module.exports = {
  availability,
  create,
  mine,
  cancel,
  list,
  rooms,
  decide,
  board,
};
