const { mongoose, embedded, values, ref } = require("./modelUtils");

// SchemaPlan.md section 3.4: schedules.
const scheduleSchema = new mongoose.Schema(
  {
    student: ref("User", true),
    term: ref("AcademicTerm", true),
    scheduleType: {
      type: String,
      enum: values("ScheduleType"),
      required: true,
    },
    template: ref("ScheduleTemplate"),
    groupNumber: Number,
    entries: { type: [embedded.ScheduleEntry], default: [] },
    workflowStatus: { type: String, required: true },
    blockingStep: String,
    statusUpdatedAt: { type: Date, required: true },
    readyForReviewAt: Date,
    readyForReviewBy: ref("User"),
    processedAt: Date,
    processedBy: ref("User"),
    createdBy: ref("User"),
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
