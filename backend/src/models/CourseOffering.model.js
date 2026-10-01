const { mongoose, embedded, values, ref, audit } = require("./modelUtils");

// SchemaPlan.md section 3.3: courseOfferings.
const courseOfferingSchema = new mongoose.Schema(
  {
    course: ref("Course", true),
    term: ref("AcademicTerm", true),
    instructors: { type: [ref("Instructor")], default: [] },
    eligibleGroups: { type: [embedded.EligibleGroup], default: [] },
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
