/**
 * @file PeerTutorOffer.model.js
 * @description A student's offer to tutor other students in one course they passed. It starts as an
 * application a coordinator approves or rejects; only approved offers are shown and get sessions.
 */

const { mongoose, ref, values } = require("./modelUtils");
const { rankScore } = require("../utils/peerTutoring");

// SchemaPlan.md section 9: peerTutorOffers.
const peerTutorOfferSchema = new mongoose.Schema(
  {
    /** The student who tutors. */
    tutor: ref("User", true),
    /** The course they tutor; they must have passed it. */
    course: ref("Course", true),
    /** What they can help with, in their own words. */
    description: { type: String, required: true, trim: true, maxlength: 1000 },
    /** Whether students see the tutor's final grade in the course. */
    showGrade: { type: Boolean, default: false },
    /**
     * PENDING until a coordinator decides; then ACTIVE (approved) or REJECTED. The tutor can pause
     * an approved offer (PAUSED), which hides it from students looking for a tutor.
     */
    status: {
      type: String,
      enum: values("PeerTutorOfferStatus"),
      required: true,
      default: "PENDING",
    },
    /** For the coordinator: why the student is a good fit to tutor the course. */
    qualifications: { type: String, trim: true, maxlength: 1000, default: "" },
    /** For the coordinator: any experience helping others with it (optional). */
    experience: { type: String, trim: true, maxlength: 500, default: "" },
    /** When the application was last sent (again after a rejection). */
    submittedAt: { type: Date },
    /** The coordinator who decided, when, and their note (required to reject). */
    reviewedBy: ref("User"),
    reviewedAt: { type: Date },
    reviewNote: { type: String, trim: true, maxlength: 500, default: "" },
    /** Number of session reviews; kept in step with peerTutoringReviews. */
    ratingCount: { type: Number, min: 0, default: 0 },
    /** Sum of their stars. */
    ratingSum: { type: Number, min: 0, default: 0 },
    /** The ranking: a Bayesian average of the stars (see utils/peerTutoring.js). */
    ratingScore: { type: Number, min: 0, default: () => rankScore(0, 0) },
  },
  { timestamps: true },
);

peerTutorOfferSchema.index({ tutor: 1, course: 1 }, { unique: true });
peerTutorOfferSchema.index({ status: 1, ratingScore: -1, ratingCount: -1 });
peerTutorOfferSchema.index({ course: 1, status: 1, ratingScore: -1 });
peerTutorOfferSchema.index({ status: 1, submittedAt: 1 });

module.exports = mongoose.model(
  "PeerTutorOffer",
  peerTutorOfferSchema,
  "peerTutorOffers",
);
