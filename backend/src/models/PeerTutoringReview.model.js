/**
 * @file PeerTutoringReview.model.js
 * @description One attendee's rating of a peer tutoring session. Reviews rank the tutors.
 */

const { mongoose, ref } = require("./modelUtils");

// SchemaPlan.md section 9: peerTutoringReviews.
const peerTutoringReviewSchema = new mongoose.Schema(
  {
    session: ref("PeerTutoringSession", true),
    /** Copied from the session, so an offer's ranking is one query. */
    offer: ref("PeerTutorOffer", true),
    tutor: ref("User", true),
    course: ref("Course", true),
    /** The attendee who rated. Never shown to other students. */
    reviewer: ref("User", true),
    rating: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
      validate: { validator: Number.isInteger, message: "Rating must be a whole number" },
    },
    comment: { type: String, trim: true, maxlength: 1000, default: "" },
  },
  { timestamps: true },
);

peerTutoringReviewSchema.index({ session: 1, reviewer: 1 }, { unique: true });
peerTutoringReviewSchema.index({ offer: 1, createdAt: -1 });

module.exports = mongoose.model(
  "PeerTutoringReview",
  peerTutoringReviewSchema,
  "peerTutoringReviews",
);
