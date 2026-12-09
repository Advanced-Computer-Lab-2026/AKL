/**
 * @file conversationMember.schema.js
 * @description Embedded schema for ConversationMember: one person's own state in a chat.
 */

const { Schema, values, ref } = require("./schemaUtils");

// SchemaPlan.md section 10: ConversationMember.
module.exports = new Schema(
  {
    user: ref("User", true),
    /** ACTIVE gets messages; LEFT stops them but keeps the history readable; DELETED hides the chat. */
    state: {
      type: String,
      enum: values("ConversationMemberState"),
      required: true,
      default: "ACTIVE",
    },
    stateChangedAt: { type: Date, required: true, default: Date.now },
    lastReadAt: Date,
  },
  { _id: false },
);
