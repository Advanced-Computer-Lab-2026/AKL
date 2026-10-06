/**
 * @file SlotGroup.model.js
 * @description Mongoose model for SlotGroup entities, defining a specific time slot for a course offering.
 */

const { mongoose, values, ref } = require("./modelUtils");

// SchemaPlan.md section 3.3: slotGroups.
/**
 * Mongoose schema for SlotGroup entities.
 * @type {mongoose.Schema}
 */
const slotGroupSchema = new mongoose.Schema(
  {
    /**
     * Reference to the CourseOffering this slot belongs to.
     * @type {mongoose.Types.ObjectId}
     */
    offering: ref("CourseOffering", true),
    /**
     * Reference to the AcademicTerm this slot is scheduled for.
     * @type {mongoose.Types.ObjectId}
     */
    term: ref("AcademicTerm", true),
    /**
     * Type of the slot (e.g., LECTURE, TUTORIAL, LAB).
     * @type {String}
     */
    type: { type: String, enum: values("SlotType"), required: true },
    /**
     * The group number for this slot.
     * @type {Number}
     */
    groupNumber: { type: Number, required: true },
    /**
     * The day of the week the slot occurs.
     * @type {String}
     */
    day: { type: String, enum: values("Day"), required: true },
    /**
     * The start time of the slot in HH:mm format.
     * @type {String}
     */
    startTime: { type: String, required: true, match: /^\d{2}:\d{2}$/ },
    /**
     * The end time of the slot in HH:mm format.
     * @type {String}
     */
    endTime: { type: String, required: true, match: /^\d{2}:\d{2}$/ },
    /**
     * The room where the slot takes place.
     * @type {String}
     */
    room: { type: String, required: true },
    /**
     * The maximum number of students allowed in this slot.
     * @type {Number}
     */
    maxCapacity: { type: Number, required: true, min: 1 },
    /**
     * The current number of students assigned to this slot.
     * @type {Number}
     */
    assignedCount: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true },
);

/**
 * Virtual field that calculates the remaining capacity of the slot.
 * @returns {number} Difference between maxCapacity and assignedCount.
 */
slotGroupSchema.virtual("remainingCapacity").get(function remainingCapacity() {
  return this.maxCapacity - this.assignedCount;
});
slotGroupSchema.set("toJSON", { virtuals: true });
slotGroupSchema.set("toObject", { virtuals: true });
slotGroupSchema.index(
  { offering: 1, type: 1, groupNumber: 1 },
  { unique: true },
);
slotGroupSchema.index({ term: 1, room: 1, day: 1, startTime: 1 });
slotGroupSchema.index({ offering: 1 });

module.exports = mongoose.model("SlotGroup", slotGroupSchema, "slotGroups");
