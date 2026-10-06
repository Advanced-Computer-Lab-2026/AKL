/**
 * @file ScheduleTemplate.model.js
 * @description Mongoose model for ScheduleTemplate entities, defining a prototype schedule for a specific major and semester.
 */

const { mongoose, embedded, values, ref, audit } = require("./modelUtils");

// SchemaPlan.md section 3.4: scheduleTemplates.
/**
 * Mongoose schema for ScheduleTemplate entities.
 * @type {mongoose.Schema}
 */
const scheduleTemplateSchema = new mongoose.Schema(
  {
    /**
     * Reference to the AcademicTerm this template is for.
     * @type {mongoose.Types.ObjectId}
     */
    term: ref("AcademicTerm", true),
    /**
     * The major this template is designed for.
     * @type {String}
     */
    major: { type: String, enum: values("Major"), required: true },
    /**
     * The recommended semester for this template.
     * @type {Number}
     */
    semester: { type: Number, required: true, min: 1, max: 10 },
    /**
     * The group number assigned to this template.
     * @type {Number}
     */
    groupNumber: { type: Number, required: true },
    /**
     * List of course entries that make up the schedule.
     * @type {embedded.ScheduleEntry[]}
     */
    entries: { type: [embedded.ScheduleEntry], required: true },
    /**
     * Status of the template (e.g., PUBLISHED, UNPUBLISHED).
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
