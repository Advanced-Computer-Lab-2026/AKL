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
    /** Credit hours for each lecture component. */
    lectures: { type: [Number], default: [], validate: { validator: (values) => values.every((value) => value >= 0) } },
    /** Credit hours for each tutorial component. */
    tutorials: { type: [Number], default: [], validate: { validator: (values) => values.every((value) => value >= 0) } },
    /** Credit hours for each lab component. */
    labs: { type: [Number], default: [], validate: { validator: (values) => values.every((value) => value >= 0) } },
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

const totalCreditHours = (course) =>
  [...(course.lectures ?? []), ...(course.tutorials ?? []), ...(course.labs ?? [])]
    .reduce((total, creditHours) => total + creditHours, 0);

courseSchema.virtual("totalCreditHours").get(function getTotalCreditHours() {
  return totalCreditHours(this);
});
// Keep the existing API field working while consumers migrate to the split fields.
courseSchema.virtual("creditHours").get(function getCreditHours() {
  return this.totalCreditHours;
});
courseSchema.virtual("creditHours").set(function setCreditHours(value) {
  this.lectures = [value];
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
