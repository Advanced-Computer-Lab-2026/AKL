/**
 * @file SlotChangeRequest.model.js
 * @description An advising student's request to change one assigned lecture, tutorial or lab slot of
 * their Ready for Student Review schedule, and the Advisor's or Coordinator's decision on it.
 */

const { mongoose, values, ref } = require("./modelUtils");

// SchemaPlan.md section 7.1: slotChangeRequests (Reqs 40-48).
const slotChangeRequestSchema = new mongoose.Schema(
  {
    student: ref("User", true),
    term: ref("AcademicTerm", true),
    schedule: ref("Schedule", true),
    course: ref("Course", true),
    offering: ref("CourseOffering", true),
    /** The component being changed: LECTURE, TUTORIAL or LAB. */
    slotType: { type: String, enum: values("SlotType"), required: true },
    /** The slot the student holds when asking; says which of the course's slot fields is meant. */
    currentSlot: ref("SlotGroup", true),
    /** The student's optional preference, e.g. a group or a day. */
    note: { type: String, trim: true, maxlength: 1000 },
    status: { type: String, enum: values("SlotChangeStatus"), required: true, default: "PENDING" },
    /** Set on creation and on every transition. */
    statusUpdatedAt: { type: Date, required: true },
    /** Set only when approved: the slot the student moves into. */
    replacementSlot: ref("SlotGroup"),
    /** The Advisor's or Coordinator's note on the decision. */
    responseNote: { type: String, trim: true, maxlength: 1000 },
    decidedBy: ref("User"),
    decidedAt: Date,
  },
  { timestamps: true },
);

slotChangeRequestSchema.index({ term: 1, status: 1, createdAt: -1 });
slotChangeRequestSchema.index({ student: 1, term: 1, createdAt: -1 });
slotChangeRequestSchema.index({ schedule: 1, status: 1 });
// One open request per held slot: asking again about the same slot has to wait for the answer.
slotChangeRequestSchema.index(
  { schedule: 1, currentSlot: 1 },
  { unique: true, partialFilterExpression: { status: "PENDING" } },
);

module.exports = mongoose.model("SlotChangeRequest", slotChangeRequestSchema, "slotChangeRequests");
