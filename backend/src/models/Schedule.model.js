/**
 * @file Schedule.model.js
 * @description Mongoose model for Schedule entities, representing a student's final course assignments for a term.
 */

const { mongoose, embedded, values, ref } = require("./modelUtils");

// SchemaPlan.md section 3.4: schedules.
/**
 * Mongoose schema for Schedule entities.
 * @type {mongoose.Schema}
 */
const scheduleSchema = new mongoose.Schema(
  {
    /**
     * Reference to the User (student) this schedule belongs to.
     * @type {mongoose.Types.ObjectId}
     */
    student: ref("User", true),
    /**
     * Reference to the AcademicTerm this schedule is for.
     * @type {mongoose.Types.ObjectId}
     */
    term: ref("AcademicTerm", true),
    /**
     * Type of the schedule (e.g., STANDARD, ADVISING).
     * @type {String}
     */
    scheduleType: {
      type: String,
      enum: values("ScheduleType"),
      required: true,
    },
    /**
     * Reference to the ScheduleTemplate used to generate this schedule.
     * @type {mongoose.Types.ObjectId}
     */
    template: ref("ScheduleTemplate"),
    /**
     * The group number assigned to the student's schedule.
     * @type {Number}
     */
    groupNumber: Number,
    /**
     * List of final course entries assigned to the student.
     * @type {embedded.ScheduleEntry[]}
     */
    entries: { type: [embedded.ScheduleEntry], default: [] },
    /**
     * The current state of the schedule in the workflow process.
     * @type {String}
     */
    workflowStatus: { type: String, required: true },
    /**
     * The step in the workflow currently blocking further progress.
     * @type {String}
     */
    blockingStep: String,
    /**
     * The timestamp when the workflow status was last updated.
     * @type {Date}
     */
    statusUpdatedAt: { type: Date, required: true },
    /**
     * The timestamp when the schedule became ready for review.
     * @type {Date}
     */
    readyForReviewAt: Date,
    /**
     * Reference to the User responsible for reviewing the schedule.
     * @type {mongoose.Types.ObjectId}
     */
    readyForReviewBy: ref("User"),
    /**
     * The timestamp when the schedule was finally processed.
     * @type {Date}
     */
    processedAt: Date,
    /**
     * Reference to the User who processed the schedule.
     * @type {mongoose.Types.ObjectId}
     */
    processedBy: ref("User"),
    /**
     * Reference to the User who created the schedule.
     * @type {mongoose.Types.ObjectId}
     */
    createdBy: ref("User"),
    /**
     * Reference to the User who last updated the schedule.
     * @type {mongoose.Types.ObjectId}
     */
    updatedBy: ref("User"),
  },
  { timestamps: true },
);

scheduleSchema.index({ student: 1, term: 1 }, { unique: true });
scheduleSchema.index({ term: 1, scheduleType: 1, workflowStatus: 1 });
scheduleSchema.index({ term: 1, blockingStep: 1 });
scheduleSchema.index({ term: 1, template: 1 });
scheduleSchema.index({ "entries.course": 1 });

module.exports = mongoose.model("Schedule", scheduleSchema, "schedules");
