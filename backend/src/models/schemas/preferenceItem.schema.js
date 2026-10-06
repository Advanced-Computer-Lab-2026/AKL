/**
 * @file preferenceItem.schema.js
 * @description Embedded schema for PreferenceItem, defining a specific scheduling preference.
 */

const { Schema, values, ref } = require("./schemaUtils");

// SchemaPlan.md embedded type: PreferenceItem.
/**
 * Mongoose schema for PreferenceItem.
 * @type {mongoose.Schema}
 */
module.exports = new Schema(
  {
    /**
     * The kind of preference (e.g., PREFERRED_DAY, AVOIDED_TIME_RANGE).
     * @type {String}
     */
    kind: { type: String, enum: values("PreferenceKind"), required: true },
    /**
     * Priority of the preference (lower number = higher priority).
     * @type {Number}
     */
    priority: { type: Number, required: true, min: 1 },
    /**
     * The specific day associated with the preference.
     * @type {String}
     */
    day: { type: String, enum: values("Day") },
    /**
     * The start time for time-range preferences in HH:mm format.
     * @type {String}
     */
    startTime: String,
    /**
     * The end time for time-range preferences in HH:mm format.
     * @type {String}
     */
    endTime: String,
    /**
     * Reference to a specific Course preferred or avoided.
     * @type {mongoose.Types.ObjectId}
     */
    course: ref("Course"),
    /**
     * The preferred or avoided slot type.
     * @type {String}
     */
    slotType: { type: String, enum: values("SlotType") },
    /**
     * The specific group number preferred or avoided.
     * @type {Number}
     */
    groupNumber: Number,
  },
  { _id: false },
);
