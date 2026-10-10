/**
 * @file scheduleEntry.schema.js
 * @description Embedded schema for ScheduleEntry, representing a single course assignment within a schedule.
 */

const { Schema, ref } = require("./schemaUtils");

// SchemaPlan.md embedded type: ScheduleEntry.
/**
 * Mongoose schema for ScheduleEntry.
 * @type {mongoose.Schema}
 */
module.exports = new Schema(
  {
    /**
     * Reference to the CourseOffering this entry is part of.
     * @type {mongoose.Types.ObjectId}
     */
    offering: ref("CourseOffering", true),
    /**
     * Reference to the Course being assigned.
     * @type {mongoose.Types.ObjectId}
     */
    course: ref("Course", true),
    /**
     * Reference to the assigned Lecture slot.
     * @type {mongoose.Types.ObjectId}
     */
    lectureSlot: ref("SlotGroup"),
    /**
     * Reference to the assigned Tutorial slot.
     * @type {mongoose.Types.ObjectId}
     */
    tutorialSlot: ref("SlotGroup"),
    /**
     * Reference to the assigned Lab slot.
     * @type {mongoose.Types.ObjectId}
     */
    labSlot: ref("SlotGroup"),
    /**
     * Second slot of each type, for courses with 4-5 weekly hours of it (one slot covers 2-3 hours).
     * @type {mongoose.Types.ObjectId}
     */
    lectureSlot2: ref("SlotGroup"),
    tutorialSlot2: ref("SlotGroup"),
    labSlot2: ref("SlotGroup"),
  },
  { _id: false },
);
