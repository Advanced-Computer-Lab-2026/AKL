const { mongoose, ref, values } = require("./modelUtils");
const schema = new mongoose.Schema(
  {
    student: ref("User", true),
    term: ref("AcademicTerm", true),
    schedule: ref("Schedule", true),
    course: ref("Course", true),
    offering: ref("CourseOffering", true),
    componentType: { type: String, enum: values("SlotType"), required: true },
    slotField: { type: String, required: true },
    currentSlot: ref("SlotGroup", true),
    preferenceNote: { type: String, trim: true, maxlength: 2000, default: "" },
    status: {
      type: String,
      enum: ["PENDING", "APPROVED", "REJECTED", "WITHDRAWN"],
      default: "PENDING",
    },
    response: { type: String, trim: true, maxlength: 2000 },
    respondedBy: ref("User"),
    respondedAt: Date,
    replacementSlot: ref("SlotGroup"),
  },
  { timestamps: true },
);
schema.index(
  { schedule: 1 },
  { unique: true, partialFilterExpression: { status: "PENDING" } },
);
schema.index({ student: 1, term: 1, createdAt: -1 });
module.exports = mongoose.model(
  "SlotChangeRequest",
  schema,
  "slotChangeRequests",
);
