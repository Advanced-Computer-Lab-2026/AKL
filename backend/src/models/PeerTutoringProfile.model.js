/**
 * @file PeerTutoringProfile.model.js
 * @description A student's peer tutoring settings: the courses they want help in and whether
 * other students can find them as a study partner.
 */

const { mongoose, ref } = require("./modelUtils");

// SchemaPlan.md section 9: peerTutoringProfiles.
const peerTutoringProfileSchema = new mongoose.Schema(
  {
    student: ref("User", true),
    /** Courses the student would like a peer to explain. */
    seekingCourses: { type: [ref("Course")], default: [] },
    /** Shown in other students' study-partner matches. Off until the student turns it on. */
    isPartnerVisible: { type: Boolean, default: false },
    /** A short introduction for possible partners. */
    bio: { type: String, trim: true, maxlength: 500, default: "" },
  },
  { timestamps: true },
);

peerTutoringProfileSchema.index({ student: 1 }, { unique: true });
peerTutoringProfileSchema.index({ isPartnerVisible: 1, seekingCourses: 1 });

module.exports = mongoose.model(
  "PeerTutoringProfile",
  peerTutoringProfileSchema,
  "peerTutoringProfiles",
);
