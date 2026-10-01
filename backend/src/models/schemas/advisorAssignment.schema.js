/**
 * @file advisorAssignment.schema.js
 * @description Embedded schema for AdvisorAssignment, tracking the relationship between a student and their advisor.
 */

const { Schema, ref } = require("./schemaUtils");

// SchemaPlan.md embedded type: AdvisorAssignment.
/**
 * Mongoose schema for AdvisorAssignment.
 * @type {mongoose.Schema}
 */
module.exports = new Schema(
  {
    /**
     * Reference to the User (advisor) assigned.
     * @type {mongoose.Types.ObjectId}
     */
    advisor: ref("User", true),
    /**
     * The timestamp when the assignment began.
     * @type {Date}
     */
    assignedAt: { type: Date, required: true },
    /**
     * Reference to the User who performed the assignment.
     * @type {mongoose.Types.ObjectId}
     */
    assignedBy: ref("User", true),
    /**
     * The timestamp when the assignment ended.
     * @type {Date}
     */
    endedAt: Date,
    /**
     * Reference to the User who ended the assignment.
     * @type {mongoose.Types.ObjectId}
     */
    endedBy: ref("User"),
  },
  { _id: false },
);
