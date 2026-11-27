/**
 * @file bachelorProject.schema.js
 * @description Embedded schema for BachelorProject: the term an advising student takes the project in.
 */

const { Schema, ref, values } = require("./schemaUtils");

// SchemaPlan.md section 7.2: BachelorProject.
/**
 * Mongoose schema for BachelorProject.
 * @type {mongoose.Schema}
 */
module.exports = new Schema(
  {
    /**
     * The season the project is taken in: Winter or Spring.
     * @type {String}
     */
    season: { type: String, enum: values("BachelorProjectSeason"), required: true },
    /**
     * The academic year of that term, e.g. "2026-2027". With the season it names one term.
     * @type {String}
     */
    academicYear: { type: String, required: true, match: /^\d{4}-\d{4}$/ },
    /**
     * Reference to the User (Advisor or Coordinator) who added or last changed it.
     * @type {mongoose.Types.ObjectId}
     */
    addedBy: ref("User", true),
    /**
     * The timestamp when it was added or last changed.
     * @type {Date}
     */
    addedAt: { type: Date, required: true },
  },
  { _id: false },
);
