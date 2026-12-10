/**
 * @file peerSessionAttendee.schema.js
 * @description Embedded schema for PeerSessionAttendee: a student who joined a peer tutoring session.
 */

const { Schema, ref } = require("./schemaUtils");

// SchemaPlan.md section 9: PeerSessionAttendee.
module.exports = new Schema(
  {
    /** The student who joined. */
    student: ref("User", true),
    /** When they joined. */
    joinedAt: { type: Date, required: true },
  },
  { _id: false },
);
