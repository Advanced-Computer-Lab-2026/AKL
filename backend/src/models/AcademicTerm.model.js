/**
 * @file AcademicTerm.model.js
 * @description Mongoose model for AcademicTerm entities, defining the temporal boundaries of a semester.
 */

const { mongoose, values, ref, audit } = require("./modelUtils");

// SchemaPlan.md section 3.2: academicTerms.
/**
 * Mongoose schema for AcademicTerm entities.
 * @type {mongoose.Schema}
 */
const academicTermSchema = new mongoose.Schema(
  {
    offeringCopyRevision: { type: Number, default: 0 },
    /**
     * The academic year (e.g., "2023-2024").
     * @type {String}
     */
    academicYear: { type: String, required: true },
    /**
     * The season of the term (e.g., WINTER, SPRING, SUMMER).
     * @type {String}
     */
    season: { type: String, enum: values("Season"), required: true },
    /**
     * The start date of the academic term.
     * @type {Date}
     */
    termStart: { type: Date, required: true },
    /**
     * The end date of the academic term.
     * @type {Date}
     */
    termEnd: { type: Date, required: true },
    /**
     * The date when teaching actually begins.
     * @type {Date}
     */
    teachingStart: { type: Date, required: true },
    /**
     * The date when teaching ends.
     * @type {Date}
     */
    teachingEnd: { type: Date, required: true },
    /**
     * The deadline for completing the advising process.
     * @type {Date}
     */
    advisingDeadline: { type: Date, required: true },
    /**
     * The deadline for submitting course swap requests.
     * @type {Date}
     */
    swapDeadline: { type: Date, required: true },
    ...audit,
  },
  { timestamps: true },
);

academicTermSchema.index({ academicYear: 1, season: 1 }, { unique: true });
academicTermSchema.index({ termStart: 1 });

module.exports = mongoose.model(
  "AcademicTerm",
  academicTermSchema,
  "academicTerms",
);
