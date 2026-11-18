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
    extraHoursRevision: { type: Number, default: 0 },
    requestRevision: { type: Number, default: 0 },
    processingVersion: { type: Number, default: 0 },
    reservedSlots: { type: [ref("SlotGroup")], default: [] },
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
     * The bachelor project added to this schedule and the season it will be taken in
     * (SchemaPlan.md section 7.2); absent when there is none.
     * @type {embedded.BachelorProject}
     */
    bachelorProject: embedded.BachelorProject,
    /**
     * The current state of the schedule in the workflow process.
     * @type {String}
     */
    workflowStatus: { type: String, required: true },
    /**
     * The timestamp when the workflow status was last updated. Set
     * automatically by the pre("validate") hook below. What the workflow is
     * waiting for ("blocking step") is NOT stored: it is derived from
     * workflowStatus by utils/blockingStep.js.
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

/**
 * statusUpdatedAt follows workflowStatus automatically: set to now when the
 * schedule is created or its workflowStatus changes. Runs on "validate" (which
 * every save() runs first) because statusUpdatedAt is required. If the same
 * save explicitly sets statusUpdatedAt, that value is kept.
 * Status changes must go through document.save() (see
 * services/scheduleWorkflow.service.js), never updateOne/findOneAndUpdate,
 * or this hook is skipped.
 */
scheduleSchema.pre("validate", function setStatusUpdatedAt() {
  const statusChanged = this.isNew || this.isModified("workflowStatus");
  if (statusChanged && !this.isModified("statusUpdatedAt")) {
    this.statusUpdatedAt = new Date();
  }
});

scheduleSchema.index({ student: 1, term: 1 }, { unique: true });
scheduleSchema.index({ term: 1, scheduleType: 1, workflowStatus: 1 });
scheduleSchema.index({ term: 1, template: 1 });
scheduleSchema.index({ "entries.course": 1 });

module.exports = mongoose.model("Schedule", scheduleSchema, "schedules");
