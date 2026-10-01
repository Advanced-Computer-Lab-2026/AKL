const { Schema, values } = require("./schemaUtils");
const AdvisorAssignment = require("./advisorAssignment.schema");

// SchemaPlan.md embedded type: StudentProfile.
module.exports = new Schema({
  studentId: { type: String, required: true, match: /^\d{2}-\d{4,5}$/ },
  studentType: { type: String, enum: values("StudentType"), required: true },
  faculty: { type: String, enum: values("Faculty"), default: "MET" },
  major: { type: String, enum: values("Major"), required: true },
  currentSemester: { type: Number, required: true, min: 1, max: 10 },
  academicStanding: {
    type: String,
    enum: values("AcademicStanding"),
    required: true,
  },
  gpa: { type: Number, min: 0.7, max: 5 },
  completedCreditHours: { type: Number, min: 0, default: 0 },
  advisingReason: String,
  advisorHistory: { type: [AdvisorAssignment], default: [] },
});
