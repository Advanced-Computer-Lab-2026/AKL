/**
 * @file MandatoryRemovalRequest.model.js
 * @description An advisor's request to remove a course from an advising student's mandatory courses for a term.
 */

const { mongoose, values, ref } = require("./modelUtils");

// SchemaPlan.md section 3.5: mandatoryRemovalRequests.
const mandatoryRemovalRequestSchema = new mongoose.Schema(
  {
    student: ref("User", true),
    term: ref("AcademicTerm", true),
    course: ref("Course", true),
    reason: { type: String, enum: values("MandatoryRemovalReason"), required: true },
    /** Optional free-text detail from the advisor. */
    note: { type: String, trim: true, maxlength: 1000 },
    status: { type: String, enum: values("RequestStatus"), required: true, default: "PENDING" },
    /** Set on creation and on every decision. */
    statusUpdatedAt: { type: Date, required: true },
    requestedBy: ref("User", true),
    /** Coordinator's note on the decision. */
    responseNote: { type: String, trim: true, maxlength: 1000 },
    decidedBy: ref("User"),
    decidedAt: Date,
  },
  { timestamps: true },
);

mandatoryRemovalRequestSchema.index({ student: 1, term: 1, course: 1 });
mandatoryRemovalRequestSchema.index({ term: 1, status: 1 });

module.exports = mongoose.model("MandatoryRemovalRequest", mandatoryRemovalRequestSchema, "mandatoryRemovalRequests");
