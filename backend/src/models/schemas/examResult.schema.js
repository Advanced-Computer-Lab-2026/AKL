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
const GRADE_POINTS = {
  Ap: 0.7, A: 1.0, Am: 1.3,
  Bp: 1.7, B: 2.0, Bm: 2.3,
  Cp: 2.7, C: 3.0, Cm: 3.3,
  Dp: 3.7, D: 4.0, F: 5.0,
};

const examResultSchema = new Schema(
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
    gradePoints: { type: Number },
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

// gradePoints always follows grade, so the two can't disagree.
examResultSchema.pre("validate", function () {
  this.gradePoints = GRADE_POINTS[this.grade];
});

module.exports = examResultSchema;
module.exports.GRADE_POINTS = GRADE_POINTS;
