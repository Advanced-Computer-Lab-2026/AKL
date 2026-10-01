const { mongoose, values, ref, audit } = require("./modelUtils");

// SchemaPlan.md section 3.2: academicTerms.
const academicTermSchema = new mongoose.Schema(
  {
    academicYear: { type: String, required: true },
    season: { type: String, enum: values("Season"), required: true },
    termStart: { type: Date, required: true },
    termEnd: { type: Date, required: true },
    teachingStart: { type: Date, required: true },
    teachingEnd: { type: Date, required: true },
    advisingDeadline: { type: Date, required: true },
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
