/**
 * @file Room.model.js
 * @description A room students can ask to reserve. Capacity comes from the room's type
 * (config/roomCatalogue.js), so it isn't stored here.
 */

const { mongoose, values } = require("./modelUtils");

const roomSchema = new mongoose.Schema(
  {
    /** The name used on class slots, e.g. "H5" or "Electronics Lab". */
    name: { type: String, required: true, unique: true, trim: true },
    type: { type: String, enum: values("RoomType"), required: true },
    /**
     * The day and period pairs the room is open. Absent for a room used by classes, which is open in
     * every period; set for a new room, so it isn't free all week.
     */
    openPeriods: {
      type: [
        new mongoose.Schema(
          {
            day: { type: String, enum: values("Day"), required: true },
            period: { type: Number, min: 1, max: 6, required: true },
          },
          { _id: false },
        ),
      ],
      default: undefined,
    },
  },
  { timestamps: true },
);

roomSchema.index({ type: 1, name: 1 });

module.exports = mongoose.model("Room", roomSchema, "rooms");
