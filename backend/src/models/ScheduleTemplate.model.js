/**
 * @file ScheduleTemplate.model.js
 * @description Mongoose model for ScheduleTemplate entities: one tutorial/lab variant of a group schedule.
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
     * Reference to the AcademicTerm this template is for (denormalised from the group schedule).
     * @type {mongoose.Types.ObjectId}
     */
    term: ref("AcademicTerm", true),
    /**
     * Reference to the GroupSchedule whose lectures this template shares.
     * @type {mongoose.Types.ObjectId}
     */
    groupSchedule: ref("GroupSchedule", true),
    /**
     * Distinguishes the templates of one group, e.g. the tutorial number "T01".
     * @type {String}
     */
    templateIdentifier: { type: String, required: true, trim: true },
    /**
     * Course entries: lectureSlot copied from the group schedule, tutorial and lab chosen here.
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
  { groupSchedule: 1, templateIdentifier: 1 },
  { unique: true },
);
scheduleTemplateSchema.index({ term: 1, publicationStatus: 1 });
scheduleTemplateSchema.index({ "entries.course": 1 });

module.exports = mongoose.model(
  "ScheduleTemplate",
  scheduleTemplateSchema,
  "scheduleTemplates",
);
