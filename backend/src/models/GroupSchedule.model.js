/**
 * @file GroupSchedule.model.js
 * @description Mongoose model for GroupSchedule entities: the lecture slots shared by a whole study group.
 */

const { mongoose, embedded, values, ref, audit } = require("./modelUtils");

// SchemaPlan.md section 3.4: groupSchedules.
/**
 * Mongoose schema for GroupSchedule entities.
 * @type {mongoose.Schema}
 */
const groupScheduleSchema = new mongoose.Schema(
  {
    /**
     * Reference to the AcademicTerm this group schedule is for.
     * @type {mongoose.Types.ObjectId}
     */
    term: ref("AcademicTerm", true),
    /**
     * The major this group belongs to.
     * @type {String}
     */
    major: { type: String, enum: values("Major"), required: true },
    /**
     * The semester this group belongs to.
     * @type {Number}
     */
    semester: { type: Number, required: true, min: 1, max: 10 },
    /**
     * The study group number.
     * @type {Number}
     */
    groupNumber: { type: Number, required: true },
    /**
     * One entry per course; only `lectureSlot` is ever set.
     * @type {embedded.ScheduleEntry[]}
     */
    entries: { type: [embedded.ScheduleEntry], required: true },
    ...audit,
  },
  { timestamps: true },
);

groupScheduleSchema.index(
  { term: 1, major: 1, semester: 1, groupNumber: 1 },
  { unique: true },
);

module.exports = mongoose.model(
  "GroupSchedule",
  groupScheduleSchema,
  "groupSchedules",
);
