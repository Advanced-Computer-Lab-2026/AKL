/**
 * @file Message.model.js
 * @description One message in a chat. Messages are never edited or deleted one by one.
 */

const { mongoose, ref } = require("./modelUtils");

// SchemaPlan.md section 10: messages.
const messageSchema = new mongoose.Schema(
  {
    conversation: ref("Conversation", true),
    sender: ref("User", true),
    body: { type: String, required: true, trim: true, minlength: 1, maxlength: 2000 },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

messageSchema.index({ conversation: 1, createdAt: -1 });

module.exports = mongoose.model("Message", messageSchema, "messages");
