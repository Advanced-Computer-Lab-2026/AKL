/**
 * @file AssistantSession.model.js
 * @description Mongoose model for AI assistant chat sessions (`No'ta`), storing
 * rolling user and assistant messages bounded to 5 user messages and 5 assistant
 * messages (10 messages maximum context window).
 */

const { mongoose, Schema, values, ref, timestamps } = require("./modelUtils");
const { AssistantMessageRole } = require("./enums");

/** Maximum stored messages per role (5 USER + 5 ASSISTANT = 10 total window). */
const MAX_MESSAGES_PER_ROLE = 5;
const MAX_CONTEXT_WINDOW = MAX_MESSAGES_PER_ROLE * 2;

const assistantLinkSchema = new Schema(
  {
    label: { type: String, required: true, trim: true, maxlength: 120 },
    to: { type: String, required: true, trim: true, maxlength: 300 },
  },
  { _id: false },
);

const assistantMessageSchema = new Schema({
  role: {
    type: String,
    enum: values("AssistantMessageRole"),
    required: true,
  },
  content: {
    type: String,
    required: true,
    trim: true,
    maxlength: 8000,
  },
  mood: {
    type: String,
    enum: values("AssistantReplyMood"),
    default: "plain",
  },
  link: {
    type: assistantLinkSchema,
    default: undefined,
  },
  metadata: {
    type: Schema.Types.Mixed,
    default: undefined,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

/**
 * Prunes older messages so at most `MAX_MESSAGES_PER_ROLE` (5) USER messages
 * and `MAX_MESSAGES_PER_ROLE` (5) ASSISTANT messages remain in chronological
 * order (maximum 10-message context window).
 *
 * @param {Array} messages
 * @returns {Array}
 */
function pruneSessionMessages(messages = []) {
  if (!Array.isArray(messages) || messages.length === 0) return [];
  let userCount = 0;
  let assistantCount = 0;
  const keptReversed = [];

  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const msg = messages[i];
    if (!msg) continue;
    if (msg.role === AssistantMessageRole.USER) {
      if (userCount >= MAX_MESSAGES_PER_ROLE) continue;
      userCount += 1;
      keptReversed.push(msg);
    } else if (msg.role === AssistantMessageRole.ASSISTANT) {
      if (assistantCount >= MAX_MESSAGES_PER_ROLE) continue;
      assistantCount += 1;
      keptReversed.push(msg);
    }
  }

  return keptReversed.reverse().slice(-MAX_CONTEXT_WINDOW);
}

const assistantSessionSchema = new Schema(
  {
    /** Client- or server-generated session identifier used by `/api/assistant`. */
    sessionId: {
      type: String,
      required: true,
      trim: true,
      maxlength: 128,
    },
    /** Authenticated owner of this assistant conversation. */
    user: ref("User", true),
    /** Optional short title derived from the first user prompt. */
    title: {
      type: String,
      trim: true,
      maxlength: 200,
      default: "",
    },
    /** Rolling conversation window (max 5 USER + 5 ASSISTANT = 10 messages). */
    messages: {
      type: [assistantMessageSchema],
      default: [],
    },
    /** Optional workflow/session context (e.g. active route, studentId, tool state). */
    context: {
      type: Schema.Types.Mixed,
      default: {},
    },
    lastMessageAt: {
      type: Date,
      default: Date.now,
    },
  },
  timestamps,
);

assistantSessionSchema.pre("validate", function enforceRollingWindow() {
  if (Array.isArray(this.messages)) {
    this.messages = pruneSessionMessages(this.messages);
  }
});

assistantSessionSchema.index({ sessionId: 1 }, { unique: true });
assistantSessionSchema.index({ user: 1, updatedAt: -1 });

const AssistantSession = mongoose.model(
  "AssistantSession",
  assistantSessionSchema,
  "assistantSessions",
);

AssistantSession.MAX_MESSAGES_PER_ROLE = MAX_MESSAGES_PER_ROLE;
AssistantSession.MAX_CONTEXT_WINDOW = MAX_CONTEXT_WINDOW;
AssistantSession.pruneSessionMessages = pruneSessionMessages;

module.exports = AssistantSession;
