/**
 * @file RoomRequest.model.js
 * @description A student's request for a room type on one day and period of one week, and the
 * coordinator's decision: which room the student gets, or why not.
 */

const { mongoose, values, ref } = require("./modelUtils");

const roomRequestSchema = new mongoose.Schema(
  {
    student: ref("User", true),
    roomType: { type: String, enum: values("RoomType"), required: true },
    day: { type: String, enum: values("Day"), required: true },
    /** 1 to 5 are class periods, 6 is after hours; see PERIODS in config/roomCatalogue.js. */
    period: { type: Number, min: 1, max: 6, required: true },
    /** The Saturday that starts the week, as YYYY-MM-DD. Everything resets with a new week. */
    weekStart: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    reason: {
      type: String,
      enum: values("RoomRequestReason"),
      required: true,
    },
    note: { type: String, trim: true, maxlength: 500, default: "" },
    status: {
      type: String,
      enum: values("RoomRequestStatus"),
      required: true,
      default: "PENDING",
    },
    /** The room the coordinator gave the student; set when approved. */
    room: ref("Room"),
    /** The coordinator's note, or the fixed reason when the room type filled up. */
    decisionNote: { type: String, trim: true, maxlength: 1000, default: "" },
    /** True when the system rejected it because the room type filled up. */
    autoRejected: { type: Boolean, default: false },
    decidedBy: ref("User"),
    decidedAt: Date,
  },
  { timestamps: true },
);

roomRequestSchema.index({ student: 1, weekStart: 1, status: 1 });
roomRequestSchema.index({ roomType: 1, weekStart: 1, day: 1, period: 1 });
roomRequestSchema.index({ status: 1, createdAt: -1 });

module.exports = mongoose.model(
  "RoomRequest",
  roomRequestSchema,
  "roomRequests",
);
