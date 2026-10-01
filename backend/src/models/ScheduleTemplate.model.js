const { mongoose, embedded, values, ref, audit } = require("./modelUtils");

// SchemaPlan.md section 3.4: scheduleTemplates.
const scheduleTemplateSchema = new mongoose.Schema(
  {
    term: ref("AcademicTerm", true),
    major: { type: String, enum: values("Major"), required: true },
    semester: { type: Number, required: true, min: 1, max: 10 },
    groupNumber: { type: Number, required: true },
    entries: { type: [embedded.ScheduleEntry], required: true },
    publicationStatus: {
      type: String,
      enum: values("PublicationStatus"),
      default: "UNPUBLISHED",
    },
    ...audit,
  },
  { timestamps: true },
);

scheduleTemplateSchema.index(
  { term: 1, major: 1, semester: 1, groupNumber: 1 },
  { unique: true },
);
scheduleTemplateSchema.index({ term: 1, publicationStatus: 1 });
scheduleTemplateSchema.index({ "entries.course": 1 });

module.exports = mongoose.model(
  "ScheduleTemplate",
  scheduleTemplateSchema,
  "scheduleTemplates",
);
