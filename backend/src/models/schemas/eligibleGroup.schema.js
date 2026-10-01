/**
 * @file eligibleGroup.schema.js
 * @description Embedded schema for EligibleGroup, defining groups of students eligible for specific course offerings.
 */

const { Schema, values } = require("./schemaUtils");

// SchemaPlan.md embedded type: EligibleGroup.
/**
 * Mongoose schema for EligibleGroup.
 * @type {mongoose.Schema}
 */
module.exports = new Schema(
  {
    /**
     * The major eligible for this group.
     * @type {String}
     */
    major: { type: String, enum: values("Major"), required: true },
    /**
     * The semester eligible for this group.
     * @type {Number}
     */
    semester: { type: Number, required: true, min: 1, max: 10 },
  },
  { _id: false },
);
