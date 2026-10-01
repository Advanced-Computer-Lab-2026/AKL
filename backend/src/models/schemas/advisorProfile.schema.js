/**
 * @file advisorProfile.schema.js
 * @description Embedded schema for AdvisorProfile, detailing the professional status of an advisor.
 */

const { Schema, values, ref } = require("./schemaUtils");

// SchemaPlan.md embedded type: AdvisorProfile.
/**
 * Mongoose schema for AdvisorProfile.
 * @type {mongoose.Schema}
 */
module.exports = new Schema(
  {
    /**
     * Current advising status (e.g., ACTIVE, REMOVED).
     * @type {String}
     */
    advisingStatus: {
      type: String,
      enum: values("AdvisingStatus"),
      default: "ACTIVE",
      required: true,
    },
    /**
     * The timestamp when the advisor profile was added.
     * @type {Date}
     */
    addedAt: { type: Date, required: true },
    /**
     * Reference to the User who added the advisor profile.
     * @type {mongoose.Types.ObjectId}
     */
    addedBy: ref("User", true),
    /**
     * The timestamp when the advisor profile was removed.
     * @type {Date}
     */
    removedAt: Date,
    /**
     * Reference to the User who removed the advisor profile.
     * @type {mongoose.Types.ObjectId}
     */
    removedBy: ref("User"),
  },
  { _id: false },
);
