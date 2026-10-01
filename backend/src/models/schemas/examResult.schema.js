const { Schema, values } = require("./schemaUtils");

// SchemaPlan.md embedded type: ExamResult.
module.exports = new Schema(
  {
    sitting: { type: String, enum: values("ExamSitting"), required: true },
    grade: { type: String, enum: values("Grade"), required: true },
    gradePoints: { type: Number, required: true },
    passed: { type: Boolean, required: true },
    recordedAt: { type: Date, required: true },
  },
  { _id: false },
);
