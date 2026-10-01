const { mongoose, values, ref, audit } = require("./modelUtils");

// SchemaPlan.md section 3.2: courses.
const courseSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, uppercase: true, trim: true },
    name: { type: String, required: true },
    creditHours: { type: Number, required: true, min: 0 },
    courseType: { type: String, enum: values("CourseType"), required: true },
    faculty: { type: String, enum: values("Faculty"), default: "MET" },
    majors: { type: [String], enum: values("Major"), required: true },
    recommendedSemester: { type: Number, required: true, min: 1, max: 10 },
    offeringSeasons: { type: [String], enum: values("Season"), required: true },
    prerequisites: { type: [ref("Course")], default: [] },
    isAvailable: { type: Boolean, default: true },
    ...audit,
  },
  { timestamps: true },
);

courseSchema.index({ code: 1 });
courseSchema.index(
  { code: 1, majors: 1, recommendedSemester: 1 },
  { unique: true },
);
courseSchema.index({ courseType: 1, majors: 1, recommendedSemester: 1 });
courseSchema.index({ isAvailable: 1 });

module.exports = mongoose.model("Course", courseSchema, "courses");
