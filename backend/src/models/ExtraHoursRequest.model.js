// SchemaPlan.md section 7: sprint 2 extra-hours workflow.
const { mongoose, ref, values, embedded } = require("./modelUtils");
const item = new mongoose.Schema(
  {
    course: ref("Course", true),
    code: String,
    name: String,
    hours: Number,
    repeated: Boolean,
    rateCents: Number,
    amountCents: Number,
  },
  { _id: false },
);
const history = new mongoose.Schema(
  {
    actor: ref("User", true),
    action: { type: String, required: true },
    note: String,
    at: { type: Date, default: Date.now },
  },
  { _id: false },
);
const schema = new mongoose.Schema(
  {
    student: ref("User", true),
    term: ref("AcademicTerm", true),
    schedule: ref("Schedule", true),
    requestedBy: ref("User", true),
    entries: { type: [embedded.ScheduleEntry], required: true },
    items: [item],
    requestedHours: Number,
    standardAllowance: Number,
    graduatingWithinYear: Boolean,
    totalHours: Number,
    amountCents: { type: Number, min: 1, required: true },
    activatedCourses: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: "Course" }],
      default: undefined,
    },
    decision: {
      type: String,
      enum: values("ExtraHoursDecision"),
      default: "PENDING",
    },
    settlementOption: {
      type: String,
      enum: values("SettlementOption"),
      default: "NONE",
    },
    settlementStatus: {
      type: String,
      enum: values("SettlementStatus"),
      default: "NOT_APPLICABLE",
    },
    open: { type: Boolean, default: true },
    decisionBy: ref("User"),
    responseNote: String,
    activatedAt: Date,
    history: [history],
  },
  { timestamps: true, optimisticConcurrency: true },
);
schema.index(
  { student: 1, term: 1 },
  { unique: true, partialFilterExpression: { open: true } },
);
schema.index({ student: 1, term: 1, createdAt: -1 });
schema.index({ requestedBy: 1, decision: 1 });
schema.index({ decision: 1, settlementOption: 1, settlementStatus: 1 });
module.exports = mongoose.model(
  "ExtraHoursRequest",
  schema,
  "extraHoursRequests",
);
