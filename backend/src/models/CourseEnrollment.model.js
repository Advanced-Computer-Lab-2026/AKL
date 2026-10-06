/**
 * @file CourseEnrollment.model.js
 * @description Mongoose model for CourseEnrollment entities, tracking a student's registration and progress in a course.
 */

const { mongoose, embedded, values, ref } = require("./modelUtils");

// SchemaPlan.md section 3.5: courseEnrollments.
/**
 * Mongoose schema for CourseEnrollment entities.
 * @type {mongoose.Schema}
 */
const courseEnrollmentSchema = new mongoose.Schema(
  {
    /**
     * Reference to the User (student) enrolled in the course.
     * @type {mongoose.Types.ObjectId}
     */
    student: ref("User", true),
    /**
     * Reference to the Course being enrolled in.
     * @type {mongoose.Types.ObjectId}
     */
    course: ref("Course", true),
    /**
     * Reference to the AcademicTerm of the enrollment.
     * @type {mongoose.Types.ObjectId}
     */
    term: ref("AcademicTerm", true),
    /**
     * Enrollment status (e.g., IN_PROGRESS, PASSED, FAILED).
     * @type {String}
     */
    status: { type: String, enum: values("EnrollmentStatus"), required: true },
    /**
     * Credit hours associated with this enrollment.
     * @type {Number}
     */
    creditHours: { type: Number, required: true },
    /**
     * List of exam results for this course enrollment.
     * @type {embedded.ExamResult[]}
     */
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
