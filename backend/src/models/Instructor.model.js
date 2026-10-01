/**
 * @file Instructor.model.js
 * @description Mongoose model for Instructor entities, managing academic staff.
 */

const { mongoose } = require("./modelUtils");

// SchemaPlan.md section 3.2: instructors.
/**
 * Mongoose schema for Instructor entities.
 * @type {mongoose.Schema}
 */
const instructorSchema = new mongoose.Schema(
  {
    /**
     * Full name of the instructor.
     * @type {String}
     */
    fullName: { type: String, required: true },
    /**
     * Contact email of the instructor.
     * @type {String}
     */
    email: String,
    /**
     * Whether the instructor is currently active.
     * @type {Boolean}
     */
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

instructorSchema.index({ fullName: 1 });

module.exports = mongoose.model("Instructor", instructorSchema, "instructors");
