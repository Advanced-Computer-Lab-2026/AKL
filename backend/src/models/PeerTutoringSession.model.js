/**
 * @file PeerTutoringSession.model.js
 * @description A revision or tutoring session a peer tutor runs for one of their offers.
 */

const { mongoose, embedded, ref, values } = require("./modelUtils");

// SchemaPlan.md section 9: peerTutoringSessions.
const peerTutoringSessionSchema = new mongoose.Schema(
  {
    offer: ref("PeerTutorOffer", true),
    /** Copied from the offer, so sessions can be filtered without a join. */
    tutor: ref("User", true),
    course: ref("Course", true),
    title: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, trim: true, maxlength: 1000, default: "" },
    startsAt: { type: Date, required: true },
    endsAt: { type: Date, required: true },
    mode: { type: String, enum: values("PeerSessionMode"), required: true },
    /** A room (e.g. C7.203) for in-person sessions; online ones use the chat's video call, so none. */
    location: {
      type: String,
      required() {
        return this.mode === "IN_PERSON";
      },
      trim: true,
      maxlength: 300,
    },
    capacity: { type: Number, required: true, min: 1, max: 50 },
    attendees: { type: [embedded.PeerSessionAttendee], default: [] },
    status: {
      type: String,
      enum: values("PeerSessionStatus"),
      required: true,
      default: "SCHEDULED",
    },
    cancelledAt: Date,
    cancelReason: { type: String, trim: true, maxlength: 500 },
  },
  { timestamps: true },
);

peerTutoringSessionSchema.pre("validate", function checkTimes() {
  if (this.startsAt && this.endsAt && this.endsAt <= this.startsAt) {
    this.invalidate("endsAt", "A session must end after it starts");
  }
  if (this.attendees && this.attendees.length > this.capacity) {
    this.invalidate("capacity", "A session can't hold more students than its capacity");
  }
});

peerTutoringSessionSchema.index({ status: 1, startsAt: 1 });
peerTutoringSessionSchema.index({ course: 1, status: 1, startsAt: 1 });
peerTutoringSessionSchema.index({ offer: 1, startsAt: -1 });
peerTutoringSessionSchema.index({ tutor: 1, startsAt: -1 });
peerTutoringSessionSchema.index({ "attendees.student": 1, startsAt: -1 });

module.exports = mongoose.model(
  "PeerTutoringSession",
  peerTutoringSessionSchema,
  "peerTutoringSessions",
);
