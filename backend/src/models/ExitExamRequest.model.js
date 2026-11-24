/**
 * @file ExitExamRequest.model.js
 * @description Req 108: an advisor's request for an exit exam in place of an advising student's one
 * remaining failed course, and the coordinator's decision on it (Req 109).
 */

const { mongoose, values, ref } = require("./modelUtils");

const exitExamRequestSchema = new mongoose.Schema(
  {
    student: ref("User", true),
    /** The term in progress when it was requested. */
    term: ref("AcademicTerm", true),
    /** The student's one remaining failed course. */
    course: ref("Course", true),
    reason: { type: String, enum: values("ExitExamReason"), required: true },
    /** Why the course can't be placed in a Winter, Spring or Summer term before graduation. */
    explanation: { type: String, trim: true, required: true, maxlength: 1000 },
    status: {
      type: String,
      enum: values("RequestStatus"),
      required: true,
      default: "PENDING",
    },
    /** Set on creation and on the decision. */
    statusUpdatedAt: { type: Date, required: true },
    requestedBy: ref("User", true),
    /** The coordinator's note on the decision. */
    responseNote: { type: String, trim: true, maxlength: 1000 },
    decidedBy: ref("User"),
    decidedAt: Date,
  },
  { timestamps: true },
);

// One exit exam per student: at most one request pending or approved at a time.
exitExamRequestSchema.index(
  { student: 1 },
  {
    unique: true,
    partialFilterExpression: { status: { $in: ["PENDING", "APPROVED"] } },
  },
);
exitExamRequestSchema.index({ status: 1, createdAt: -1 });

module.exports = mongoose.model(
  "ExitExamRequest",
  exitExamRequestSchema,
  "exitExamRequests",
);
