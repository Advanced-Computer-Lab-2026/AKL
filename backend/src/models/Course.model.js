/**
 * @file Course.model.js
 * @description Mongoose model for Course entities, representing academic courses offered.
 */

const { mongoose, values, ref, audit } = require("./modelUtils");

// SchemaPlan.md section 3.2: courses.
/**
 * Mongoose schema for Course entities.
 * @type {mongoose.Schema}
 */
const courseSchema = new mongoose.Schema(
  {
    /**
     * Unique course code (e.g., "CS101").
     * @type {String}
     */
    code: { type: String, required: true, uppercase: true, trim: true },
    /**
     * Descriptive name of the course.
     * @type {String}
     */
    name: { type: String, required: true },
    /** Weekly lecture hours from the curriculum. */
    lectureHours: { type: Number, default: 0, min: 0 },
    /** Weekly tutorial hours from the curriculum. */
    tutorialHours: { type: Number, default: 0, min: 0 },
    /** Weekly lab hours from the curriculum. */
    labHours: { type: Number, default: 0, min: 0 },
    /**
     * Category of the course (e.g., CORE, ELECTIVE, HUMA).
     * @type {String}
     */
    courseType: { type: String, enum: values("CourseType"), required: true },
    /**
     * Faculty responsible for the course.
     * @type {String}
     */
    faculty: { type: String, enum: values("Faculty"), default: "MET" },
    /**
     * List of majors for which this course is applicable.
     * @type {String[]}
     */
    majors: { type: [String], enum: values("Major"), required: true },
    /**
     * The semester in which this course is typically recommended for students.
     * @type {Number}
     */
    recommendedSemester: { type: Number, required: true, min: 1, max: 10 },
    /**
     * Seasons during which this course is typically offered.
     * @type {String[]}
     */
    offeringSeasons: { type: [String], enum: values("Season"), required: true },
    /**
     * Courses that must be completed before taking this course.
     * @type {mongoose.Types.ObjectId[]}
     */
    prerequisites: { type: [ref("Course")], default: [] },
    /**
     * Whether the course is currently available for enrollment.
     * @type {Boolean}
     */
    isAvailable: { type: Boolean, default: true },
    ...audit,
  },
  { timestamps: true },
);

courseSchema.virtual("totalHours").get(function getTotalHours() {
  return (this.lectureHours ?? 0) + (this.tutorialHours ?? 0) + (this.labHours ?? 0);
});
courseSchema.set("toJSON", { virtuals: true });
courseSchema.set("toObject", { virtuals: true });

courseSchema.index({ code: 1 });
courseSchema.index(
  { code: 1, majors: 1, recommendedSemester: 1 },
  { unique: true },
);
courseSchema.index({ courseType: 1, majors: 1, recommendedSemester: 1 });
courseSchema.index({ isAvailable: 1 });

module.exports = mongoose.model("Course", courseSchema, "courses");
