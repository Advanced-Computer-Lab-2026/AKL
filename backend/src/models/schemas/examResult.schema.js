/**
 * @file examResult.schema.js
 * @description Embedded schema for ExamResult, recording the outcome of a student's exam attempt.
 */

const { Schema, values } = require("./schemaUtils");

// SchemaPlan.md embedded type: ExamResult.
/**
 * Mongoose schema for ExamResult.
 * @type {mongoose.Schema}
 */
module.exports = new Schema(
  {
    /**
     * The exam sitting type (e.g., REGULAR, FIRST_MAKEUP).
     * @type {String}
     */
    sitting: { type: String, enum: values("ExamSitting"), required: true },
    /**
     * The grade received (e.g., "A", "B").
     * @type {String}
     */
    grade: { type: String, enum: values("Grade"), required: true },
    /**
     * The numeric points associated with the grade.
     * @type {Number}
     */
    gradePoints: { type: Number, required: true },
    /**
     * Whether the student passed the exam.
     * @type {Boolean}
     */
    passed: { type: Boolean, required: true },
    /**
     * The timestamp when the result was recorded.
     * @type {Date}
     */
    recordedAt: { type: Date, required: true },
  },
  { _id: false },
);
