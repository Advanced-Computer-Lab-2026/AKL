/**
 * @file AssistantSession.model.js
 * @description Mongoose model for AI assistant chat sessions (`No'ta`), storing:
 * - Rolling user and assistant messages bounded to 5 user + 5 assistant (10 total).
 * - Pre-turn `chatBackup` copy to recover cleanly in case of session corruption.
 * - `actionSnapshots` capturing pre-change data for every tool execution so changes
 *   can roll back automatically on error or when the user clicks "Revert changes".
 */

const { mongoose, Schema, values, ref, timestamps } = require("./modelUtils");
const { AssistantMessageRole } = require("./enums");

/** Maximum stored messages per role (20 USER + 20 ASSISTANT = 40 total window). */
const MAX_MESSAGES_PER_ROLE = 20;
const MAX_CONTEXT_WINDOW = MAX_MESSAGES_PER_ROLE * 2;
/** Cap stored action snapshots per session so the document stays bounded. */
const MAX_ACTION_SNAPSHOTS = 20;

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
    maxlength: 64000,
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
  links: {
    type: [assistantLinkSchema],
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

const actionSnapshotSchema = new Schema(
  {
    snapshotId: { type: String, required: true },
    callId: { type: String, required: true },
    toolName: { type: String, required: true },
    kind: {
      type: String,
      enum: ["FRONTEND", "BACKEND"],
      required: true,
    },
    args: { type: Schema.Types.Mixed, default: {} },
    /** Pre-tool state captured at Stage 5 before mutating data. */
    beforeState: { type: Schema.Types.Mixed, default: {} },
    /** Target/post-tool state after execution. */
    afterState: { type: Schema.Types.Mixed, default: {} },
    status: {
      type: String,
      enum: ["CAPTURED", "APPLIED", "REVERTED", "ROLLED_BACK"],
      default: "CAPTURED",
    },
    createdAt: { type: Date, default: Date.now },
    revertedAt: { type: Date, default: undefined },
  },
  { _id: false },
);

const pendingToolCallSchema = new Schema(
  {
    callId: { type: String, required: true },
    snapshotId: { type: String, default: undefined },
    toolName: { type: String, required: true },
    args: { type: Schema.Types.Mixed, default: {} },
    roles: { type: [String], default: [] },
    danger: { type: Boolean, default: true },
    kind: {
      type: String,
      enum: ["FRONTEND", "BACKEND"],
      default: "BACKEND",
    },
    confirmation: {
      title: { type: String, default: "" },
      description: { type: String, default: "" },
      confirmLabel: { type: String, default: "Confirm" },
    },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const chatBackupSchema = new Schema(
  {
    title: { type: String, default: "" },
    messages: { type: [assistantMessageSchema], default: [] },
    context: { type: Schema.Types.Mixed, default: {} },
    pendingToolCall: { type: pendingToolCallSchema, default: null },
    lastMessageAt: { type: Date, default: Date.now },
    backedUpAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

/**
 * Stage 8 helper: Prunes older messages so at most `MAX_MESSAGES_PER_ROLE` (5)
 * USER messages and `MAX_MESSAGES_PER_ROLE` (5) ASSISTANT messages remain in
 * chronological order (maximum 10-message context window).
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
    /** Stage 2 backup snapshot of the chat before the latest turn, for corruption recovery. */
    chatBackup: {
      type: chatBackupSchema,
      default: null,
    },
    /** Stage 5 pre-change data snapshots for reversible tools ("Revert changes" / error rollback). */
    actionSnapshots: {
      type: [actionSnapshotSchema],
      default: [],
    },
    /** Optional workflow/session context (e.g. active route, palette, studentId). */
    context: {
      type: Schema.Types.Mixed,
      default: {},
    },
    /** Stage 7 pending `danger: true` backend tool call awaiting user confirmation popup. */
    pendingToolCall: {
      type: pendingToolCallSchema,
      default: null,
    },
    lastMessageAt: {
      type: Date,
      default: Date.now,
    },
  },
  timestamps,
);

assistantSessionSchema.pre("validate", function enforceRollingBounds() {
  if (Array.isArray(this.messages)) {
    this.messages = pruneSessionMessages(this.messages);
  }
  if (
    Array.isArray(this.actionSnapshots) &&
    this.actionSnapshots.length > MAX_ACTION_SNAPSHOTS
  ) {
    this.actionSnapshots = this.actionSnapshots.slice(-MAX_ACTION_SNAPSHOTS);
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
AssistantSession.MAX_ACTION_SNAPSHOTS = MAX_ACTION_SNAPSHOTS;
AssistantSession.pruneSessionMessages = pruneSessionMessages;

module.exports = AssistantSession;
