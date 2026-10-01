/**
 * @file CourseOffering.model.js
 * @description Mongoose model for CourseOffering entities, linking courses to specific terms and instructors.
 */

const { mongoose, embedded, values, ref, audit } = require("./modelUtils");

// SchemaPlan.md section 3.3: courseOfferings.
/**
 * Mongoose schema for CourseOffering entities.
 * @type {mongoose.Schema}
 */
const courseOfferingSchema = new mongoose.Schema(
  {
    /**
     * Reference to the Course being offered.
     * @type {mongoose.Types.ObjectId}
     */
    course: ref("Course", true),
    /**
     * Reference to the AcademicTerm during which the course is offered.
     * @type {mongoose.Types.ObjectId}
     */
    term: ref("AcademicTerm", true),
    /**
     * List of Instructors teaching this offering.
     * @type {mongoose.Types.ObjectId[]}
     */
    instructors: { type: [ref("Instructor")], default: [] },
    /**
     * Groups of students eligible for this offering.
     * @type {embedded.EligibleGroup[]}
     */
    eligibleGroups: { type: [embedded.EligibleGroup], default: [] },
    /**
     * Status of the offering (e.g., PUBLISHED, UNPUBLISHED).
     * @type {String}
     */
    publicationStatus: {
      type: String,
      enum: values("PublicationStatus"),
      default: "UNPUBLISHED",
    },
    ...audit,
  },
  { timestamps: true },
);

courseOfferingSchema.index({ course: 1, term: 1 }, { unique: true });
courseOfferingSchema.index({ term: 1, publicationStatus: 1 });

module.exports = mongoose.model(
  "CourseOffering",
  courseOfferingSchema,
  "courseOfferings",
);
