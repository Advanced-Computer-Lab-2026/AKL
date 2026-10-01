const { mongoose, embedded, values, ref } = require("./modelUtils");

// SchemaPlan.md section 3.5: courseEnrollments.
const courseEnrollmentSchema = new mongoose.Schema(
  {
    student: ref("User", true),
    course: ref("Course", true),
    term: ref("AcademicTerm", true),
    status: { type: String, enum: values("EnrollmentStatus"), required: true },
    creditHours: { type: Number, required: true },
    results: { type: [embedded.ExamResult], default: [] },
  },
  { timestamps: true },
);

courseEnrollmentSchema.index(
  { student: 1, course: 1, term: 1 },
  { unique: true },
);
courseEnrollmentSchema.index({ student: 1, status: 1 });
courseEnrollmentSchema.index({ student: 1, term: 1 });

module.exports = mongoose.model(
  "CourseEnrollment",
  courseEnrollmentSchema,
  "courseEnrollments",
);
