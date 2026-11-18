/**
 * @file bachelorProject.schema.js
 * @description Embedded schema for BachelorProject: the project added to an advising student's schedule.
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
     * The season the project will be taken in: Winter or Spring.
     * @type {String}
     */
    season: { type: String, enum: values("BachelorProjectSeason"), required: true },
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
