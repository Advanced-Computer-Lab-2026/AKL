/**
 * @file assistant.service.js
 * @description Manages persistent MongoDB AI assistant sessions (`AssistantSession`),
 * enforces the 5-user / 5-assistant (10-message) rolling context window, and
 * dispatches incoming messages into `assistantPipeline.service.js`.
 */

const { AssistantSession } = require("../models");
const { AssistantMessageRole } = require("../models/enums");
const AppError = require("../utils/AppError");
const {
  BRAIN_OFFLINE_MESSAGE,
  runAssistantPipeline,
} = require("./assistantPipeline.service");

const {
  MAX_MESSAGES_PER_ROLE,
  MAX_CONTEXT_WINDOW,
  pruneSessionMessages,
} = AssistantSession;

/**
 * Pairs sequential USER and ASSISTANT messages into frontend `ChatEntry` items
 * (`{ id, question, reply: { text, mood, link } }`) so the chat UI can render
 * directly from a session response.
 *
 * @param {Array} messages
 * @returns {Array<{ id: number, question: string | null, reply: { text: string, mood: string, link?: { label: string, to: string } } }>}
 */
const buildChatEntries = (messages = []) => {
  const entries = [];
  let pendingQuestion = null;

  for (const msg of messages) {
    if (msg.role === AssistantMessageRole.USER) {
      if (pendingQuestion !== null) {
        entries.push({
          id: entries.length + 1,
          question: pendingQuestion,
          reply: { text: BRAIN_OFFLINE_MESSAGE, mood: "bad" },
        });
      }
      pendingQuestion = msg.content;
    } else if (msg.role === AssistantMessageRole.ASSISTANT) {
      entries.push({
        id: entries.length + 1,
        question: pendingQuestion,
        reply: {
          text: msg.content,
          mood: msg.mood || "plain",
          ...(msg.link?.to
            ? { link: { label: msg.link.label, to: msg.link.to } }
            : {}),
        },
      });
      pendingQuestion = null;
    }
  }

  if (pendingQuestion !== null) {
    entries.push({
      id: entries.length + 1,
      question: pendingQuestion,
      reply: { text: BRAIN_OFFLINE_MESSAGE, mood: "bad" },
    });
  }

  return entries;
};

/**
 * Formats an `AssistantSession` document for API responses.
 */
const serializeSession = (session) => {
  const pruned = pruneSessionMessages(session.messages || []);
  return {
    sessionId: session.sessionId,
    userId: String(session.user),
    title: session.title || "",
    maxMessagesPerRole: MAX_MESSAGES_PER_ROLE,
    maxContextWindow: MAX_CONTEXT_WINDOW,
    messages: pruned.map((msg) => ({
      id: msg._id ? String(msg._id) : undefined,
      role: msg.role === AssistantMessageRole.USER ? "user" : "assistant",
      content: msg.content,
      ...(msg.role === AssistantMessageRole.ASSISTANT
        ? { mood: msg.mood || "plain" }
        : {}),
      ...(msg.link?.to
        ? { link: { label: msg.link.label, to: msg.link.to } }
        : {}),
      ...(msg.metadata !== undefined ? { metadata: msg.metadata } : {}),
      createdAt: msg.createdAt,
    })),
    entries: buildChatEntries(pruned),
    context: session.context ?? {},
    lastMessageAt: session.lastMessageAt,
    createdAt: session.createdAt,
    updatedAt: session.updatedAt,
  };
};

/**
 * Finds an existing session owned by `user._id` or initializes a new empty
 * session with `sessionId`. Rejects access if `sessionId` belongs to another user.
 */
const findOrCreateUserSession = async (user, sessionId) => {
  const normalizedId = String(sessionId).trim();
  let session = await AssistantSession.findOne({ sessionId: normalizedId });

  if (session) {
    if (String(session.user) !== String(user._id)) {
      throw new AppError(
        "Assistant session not found.",
        404,
        "ASSISTANT_SESSION_NOT_FOUND",
      );
    }
    return session;
  }

  try {
    session = await AssistantSession.create({
      sessionId: normalizedId,
      user: user._id,
      messages: [],
      context: {},
      lastMessageAt: new Date(),
    });
    return session;
  } catch (err) {
    if (err?.code === 11000) {
      const raced = await AssistantSession.findOne({ sessionId: normalizedId });
      if (raced && String(raced.user) === String(user._id)) {
        return raced;
      }
      throw new AppError(
        "Assistant session not found.",
        404,
        "ASSISTANT_SESSION_NOT_FOUND",
      );
    }
    throw err;
  }
};

/**
 * Returns the stored session for `{ sessionId }` so the frontend can construct
 * the chat history.
 */
const getSession = async ({ user, sessionId }) => {
  const session = await findOrCreateUserSession(user, sessionId);
  return serializeSession(session);
};

/**
 * Handles `POST /api/assistant`:
 * - `{ sessionId }` only -> returns the serialized session JSON directly.
 * - `{ sessionId, message }` -> appends the user message, runs the AI pipeline
 *   with the rolling <= 10-message context window (up to 5 user + 5 assistant),
 *   appends the assistant reply, prunes older messages, saves, and returns JSON.
 */
const processAssistantRequest = async ({
  user,
  sessionId,
  message,
  context,
}) => {
  const session = await findOrCreateUserSession(user, sessionId);

  if (context && typeof context === "object") {
    session.context = { ...(session.context || {}), ...context };
  }

  const trimmedMessage = typeof message === "string" ? message.trim() : "";
  if (!trimmedMessage) {
    if (context && typeof context === "object") {
      await session.save();
    }
    return serializeSession(session);
  }

  const now = new Date();
  if (!session.title) {
    session.title = trimmedMessage.slice(0, 120);
  }

  session.messages.push({
    role: AssistantMessageRole.USER,
    content: trimmedMessage,
    createdAt: now,
  });
  session.messages = pruneSessionMessages(session.messages);

  const contextWindow = session.messages.map((m) => ({
    role: m.role === AssistantMessageRole.USER ? "user" : "assistant",
    content: m.content,
  }));

  const pipelineResult = await runAssistantPipeline({
    user,
    session,
    message: trimmedMessage,
    contextWindow,
  });

  const replyPayload = pipelineResult?.reply || {
    content: BRAIN_OFFLINE_MESSAGE,
    mood: "bad",
  };

  session.messages.push({
    role: AssistantMessageRole.ASSISTANT,
    content: replyPayload.content || BRAIN_OFFLINE_MESSAGE,
    mood: replyPayload.mood || "plain",
    ...(replyPayload.link?.to ? { link: replyPayload.link } : {}),
    ...(replyPayload.metadata !== undefined
      ? { metadata: replyPayload.metadata }
      : {}),
    createdAt: new Date(),
  });

  session.messages = pruneSessionMessages(session.messages);
  session.lastMessageAt = new Date();
  await session.save();

  return {
    ...serializeSession(session),
    pipelineImplemented: Boolean(pipelineResult?.implemented),
    reply: {
      text: replyPayload.content || BRAIN_OFFLINE_MESSAGE,
      mood: replyPayload.mood || "plain",
      ...(replyPayload.link?.to ? { link: replyPayload.link } : {}),
    },
  };
};

module.exports = {
  MAX_MESSAGES_PER_ROLE,
  MAX_CONTEXT_WINDOW,
  buildChatEntries,
  serializeSession,
  getSession,
  processAssistantRequest,
};
