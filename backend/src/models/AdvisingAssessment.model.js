// SchemaPlan.md section 7: sprint 2 extra-hours workflow.
const { mongoose, ref } = require("./modelUtils");
const schema = new mongoose.Schema(
  {
    student: ref("User", true),
    term: ref("AcademicTerm", true),
    expectedGraduationDate: Date,
    evidence: { type: String, required: true },
    updatedBy: ref("User", true),
  },
  { timestamps: true },
);
schema.index({ student: 1, term: 1 }, { unique: true });
module.exports = mongoose.model(
  "AdvisingAssessment",
  schema,
  "advisingAssessments",
);
