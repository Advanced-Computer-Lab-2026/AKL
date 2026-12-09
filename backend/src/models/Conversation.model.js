/**
 * @file Conversation.model.js
 * @description A chat: advisor with one of their students, or the group chat of a tutoring session.
 */

const { mongoose, embedded, ref, values } = require("./modelUtils");

// SchemaPlan.md section 10: conversations.
const conversationSchema = new mongoose.Schema(
  {
    type: { type: String, enum: values("ConversationType"), required: true },
    /** DIRECT only. */
    student: ref("User"),
    advisor: ref("User"),
    /** PEER_SESSION only. */
    session: ref("PeerTutoringSession"),
    members: { type: [embedded.ConversationMember], default: [] },
    lastMessageAt: Date,
    lastMessagePreview: { type: String, maxlength: 120 },
  },
  { timestamps: true },
);

conversationSchema.pre("validate", function checkKind() {
  if (this.type === "DIRECT" && (!this.student || !this.advisor || this.session)) {
    this.invalidate("type", "A direct chat needs a student and an advisor, and no session");
  }
  if (this.type === "PEER_SESSION" && (!this.session || this.student || this.advisor)) {
    this.invalidate("type", "A session chat needs a session, and no student or advisor");
  }
});

conversationSchema.index(
  { student: 1, advisor: 1 },
  { unique: true, partialFilterExpression: { type: "DIRECT" } },
);
conversationSchema.index(
  { session: 1 },
  { unique: true, partialFilterExpression: { type: "PEER_SESSION" } },
);
conversationSchema.index({ lastMessageAt: -1 });

module.exports = mongoose.model("Conversation", conversationSchema, "conversations");
