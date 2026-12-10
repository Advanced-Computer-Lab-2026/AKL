/**
 * @file StudyPartnerRequest.model.js
 * @description A one-to-one study partnership between two students: each explains a course they
 * are strong in to the other.
 */

const { mongoose, ref, values } = require("./modelUtils");

// SchemaPlan.md section 9: studyPartnerRequests.
const studyPartnerRequestSchema = new mongoose.Schema(
  {
    requester: ref("User", true),
    recipient: ref("User", true),
    /** Both student ids, sorted and joined, so a pair has one open partnership at a time. */
    pairKey: { type: String, required: true },
    /** The course the requester explains (one of their tutor offers). */
    offeredCourse: ref("Course", true),
    /** The course the recipient explains (one of their tutor offers). */
    wantedCourse: ref("Course", true),
    message: { type: String, trim: true, maxlength: 500, default: "" },
    status: {
      type: String,
      enum: values("StudyPartnerStatus"),
      required: true,
      default: "PENDING",
    },
    /** True while PENDING or ACCEPTED; backs the one-open-partnership-per-pair index. */
    isOpen: { type: Boolean, required: true, default: true },
    respondedAt: Date,
    endedAt: Date,
    endedBy: ref("User"),
  },
  { timestamps: true },
);

studyPartnerRequestSchema.pre("validate", function syncOpen() {
  this.isOpen = this.status === "PENDING" || this.status === "ACCEPTED";
  if (this.requester && this.recipient && String(this.requester) === String(this.recipient)) {
    this.invalidate("recipient", "A student can't partner with themselves");
  }
});

studyPartnerRequestSchema.index(
  { pairKey: 1 },
  { unique: true, partialFilterExpression: { isOpen: true } },
);
studyPartnerRequestSchema.index({ requester: 1, status: 1, createdAt: -1 });
studyPartnerRequestSchema.index({ recipient: 1, status: 1, createdAt: -1 });

module.exports = mongoose.model(
  "StudyPartnerRequest",
  studyPartnerRequestSchema,
  "studyPartnerRequests",
);
