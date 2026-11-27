const { mongoose, embedded, ref } = require("./modelUtils");
const snapshot = new mongoose.Schema(
  {
    groupNumber: { type: Number, required: true },
    tutorialNumber: Number,
    tutorialGroupNumber: Number,
    template: ref("ScheduleTemplate"),
    entries: { type: [embedded.ScheduleEntry], required: true },
  },
  { _id: false },
);
const schema = new mongoose.Schema(
  {
    student: ref("User", true),
    term: ref("AcademicTerm", true),
    schedule: ref("Schedule", true),
    current: { type: snapshot, required: true },
    // Legacy display data only; matching always uses desiredTutorialAssignments.
    desiredTutorials: { type: [Number], default: [] },
    desiredTutorialAssignments: { type: [new mongoose.Schema({
      groupNumber: { type: Number, required: true, min: 1 },
      tutorialNumber: { type: Number, required: true, min: 1 },
    }, { _id: false })], default: [] },
    courseCodes: { type: [String], required: true },
    status: {
      type: String,
      enum: ["OPEN", "COMPLETED", "WITHDRAWN", "EXPIRED", "DELETED"],
      default: "OPEN",
    },
    expiresAt: { type: Date, required: true },
    completedBy: ref("User"),
    counterpart: snapshot,
    completedAt: Date,
    invalidationReason: String,
    ignoredBy: { type: [ref("User")], default: [], select: false },
  },
  { timestamps: true },
);
// Across terms too: a student has at most one active request.
schema.index(
  { student: 1 },
  { unique: true, partialFilterExpression: { status: "OPEN" } },
);
schema.index({ term: 1, status: 1, desiredTutorials: 1 });
schema.index({ term: 1, status: 1, "desiredTutorialAssignments.groupNumber": 1, "desiredTutorialAssignments.tutorialNumber": 1 });
schema.index({ completedBy: 1, createdAt: -1 });
module.exports = mongoose.model(
  "ScheduleSwapRequest",
  schema,
  "scheduleSwapRequests",
);
