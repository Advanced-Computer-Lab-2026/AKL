const { z } = require("zod");
const { objectId, paginationQuery } = require("./common");
const { RESERVABLE_DAYS } = require("../config/roomCatalogue");
const E = require("../models/enums");

const roomType = z.enum(Object.values(E.RoomType), {
  error: "Choose a room type",
});
const day = z.enum(RESERVABLE_DAYS, { error: "Choose a day" });

const toArray = (val) => {
  if (val === undefined || val === null || val === "") return undefined;
  if (Array.isArray(val)) return val;
  if (typeof val === "string")
    return val
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  return val;
};

/** GET /api/room-reservations/availability query. */
const availabilityQuery = z.object({ type: roomType });

/** POST /api/room-reservations/requests body. */
const createRequestSchema = z
  .object({
    roomType,
    day,
    period: z.coerce
      .number({ error: "Choose a period" })
      .int()
      .min(1, "Choose a period")
      .max(6, "Choose a period"),
    reason: z.enum(Object.values(E.RoomRequestReason), {
      error: "Choose a reason",
    }),
    note: z
      .string()
      .trim()
      .max(500, "The note can be at most 500 characters")
      .default(""),
  })
  .refine((body) => body.reason !== "OTHER" || body.note.length > 0, {
    path: ["note"],
    error: "You must add a note explaining what you need the room for",
  });

/** GET /api/room-reservations/requests/mine query. */
const mineQuery = z.object({
  scope: z.enum(["week", "all"]).catch("week"),
});

/** GET /api/room-reservations/requests query (coordinator). */
const listQuery = z.object({
  scope: z.enum(["week", "all"]).catch("week"),
  status: z.preprocess(
    toArray,
    z.array(z.enum(Object.values(E.RoomRequestStatus))).min(1).optional(),
  ),
  roomType: roomType.optional().catch(undefined),
  day: day.optional().catch(undefined),
  reason: z.enum(Object.values(E.RoomRequestReason)).optional().catch(undefined),
  q: z.string().trim().max(100).optional(),
  after: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .catch(undefined),
  order: z.enum(["newest", "oldest"]).catch("newest"),
  ...paginationQuery,
});

/** POST /api/room-reservations/requests/:id/decision body. */
const decisionSchema = z.object({
  outcome: z.enum(["APPROVED", "REJECTED"], {
    error: "Outcome must be APPROVED or REJECTED",
  }),
  roomId: objectId("Room").optional(),
  note: z
    .string()
    .trim()
    .max(1000, "The note can be at most 1000 characters")
    .default(""),
});

/** GET /api/room-reservations/board query. */
const boardQuery = z.object({ type: roomType });

module.exports = {
  availabilityQuery,
  createRequestSchema,
  mineQuery,
  listQuery,
  decisionSchema,
  boardQuery,
};
