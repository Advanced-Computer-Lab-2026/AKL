/**
 * @file assistant.service.js
 * @description Manages persistent MongoDB chat sessions (`AssistantSession`) and
 * delegates each user turn directly to the Gemini Web-style function-calling agent
 * (`assistantAgent.service.js`).
 */

const { AssistantSession } = require("../models");
const { AssistantMessageRole } = require("../models/enums");
const AppError = require("../utils/AppError");
const {
  GEMINI_FUNCTION_DECLARATIONS,
  runAssistantAgentTurn,
} = require("./assistantAgent.service");

const {
  MAX_MESSAGES_PER_ROLE,
  MAX_CONTEXT_WINDOW,
  pruneSessionMessages,
} = AssistantSession;

const OFFLINE_MESSAGE =
  "I can't connect to my brain right now, please wait a moment";

/**
 * Pairs sequential USER and ASSISTANT messages into frontend `ChatEntry` items
 * (`{ id, question, reply: { text, mood, link } }`).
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
          reply: { text: OFFLINE_MESSAGE, mood: "bad" },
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
          ...(Array.isArray(msg.links) && msg.links.length > 0
            ? {
                links: msg.links
                  .filter((l) => l?.to)
                  .map((l) => ({ label: l.label, to: l.to })),
              }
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
      reply: { text: OFFLINE_MESSAGE, mood: "bad" },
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
      mood: msg.mood || "plain",
      ...(msg.link?.to
        ? { link: { label: msg.link.label, to: msg.link.to } }
        : {}),
      ...(Array.isArray(msg.links) && msg.links.length > 0
        ? {
            links: msg.links
              .filter((l) => l?.to)
              .map((l) => ({ label: l.label, to: l.to })),
          }
        : {}),
      ...(msg.metadata !== undefined ? { metadata: msg.metadata } : {}),
      createdAt: msg.createdAt,
    })),
    entries: buildChatEntries(pruned),
    context: session.context || {},
    pendingToolCall: null,
    lastMessageAt: session.lastMessageAt,
    createdAt: session.createdAt,
    updatedAt: session.updatedAt,
  };
};

/**
 * Finds a session owned by `user._id` or creates a new one if `sessionId` is unused.
 */
const findOrCreateUserSession = async (user, sessionId) => {
  const cleanId = String(sessionId || "").trim();
  if (!cleanId) {
    throw new AppError("sessionId is required", 400, "VALIDATION_ERROR");
  }

  const existing = await AssistantSession.findOne({ sessionId: cleanId });
  if (existing) {
    if (String(existing.user) !== String(user._id)) {
      throw new AppError(
        "Assistant session not found",
        404,
        "ASSISTANT_SESSION_NOT_FOUND",
      );
    }
    return existing;
  }

  return AssistantSession.create({
    sessionId: cleanId,
    user: user._id,
    title: "",
    messages: [],
    context: {},
  });
};

const getSession = async ({ user, sessionId }) => {
  let session = await findOrCreateUserSession(user, sessionId);
  return {
    ...serializeSession(session),
    availableTools: GEMINI_FUNCTION_DECLARATIONS,
  };
};

const processAssistantRequest = async ({
  user,
  sessionId,
  message,
  context,
  signal,
}) => {
  let session = await findOrCreateUserSession(user, sessionId);

  if (message === undefined || message === null || String(message).trim() === "") {
    return {
      ...serializeSession(session),
      availableTools: GEMINI_FUNCTION_DECLARATIONS,
    };
  }

  const trimmedMessage = String(message).trim();

  if (context && typeof context === "object") {
    session.context = {
      ...(session.context || {}),
      ...context,
    };
  }

  const history = pruneSessionMessages(session.messages || []).map((m) => ({
    role: m.role === AssistantMessageRole.USER ? "user" : "assistant",
    content: m.content,
  }));

  const agentResult = await runAssistantAgentTurn({
    user,
    message: trimmedMessage,
    history,
    sessionContext: session.context || {},
    signal,
  });

  if (signal?.aborted || agentResult.aborted) {
    return {
      ...serializeSession(session),
      aborted: true,
      availableTools: GEMINI_FUNCTION_DECLARATIONS,
      pipelineImplemented: true,
      toolCalls: [],
      reply: { text: "Stopped generating.", mood: "plain" },
    };
  }

  const replyPayload = agentResult.reply || {
    content: OFFLINE_MESSAGE,
    mood: "bad",
  };
  const replyContent = String(replyPayload.content || OFFLINE_MESSAGE).slice(
    0,
    63900,
  );
  const replyMood = ["ok", "bad", "plain"].includes(replyPayload.mood)
    ? replyPayload.mood
    : "ok";

  const toolCalls = agentResult.toolCalls || [];
  const themeCall = toolCalls.find((c) => c.toolName === "change_theme");

  const userMsg = {
    role: AssistantMessageRole.USER,
    content: trimmedMessage,
    createdAt: new Date(),
  };
  const assistantMsg = {
    role: AssistantMessageRole.ASSISTANT,
    content: replyContent,
    mood: replyMood,
    ...(replyPayload.link?.to ? { link: replyPayload.link } : {}),
    ...(Array.isArray(replyPayload.links) && replyPayload.links.length > 0
      ? { links: replyPayload.links }
      : {}),
    createdAt: new Date(),
  };

  const applyMessagesAndSave = async (targetDoc) => {
    if (!targetDoc.title) {
      targetDoc.title = trimmedMessage.slice(0, 120);
    }
    if (context && typeof context === "object") {
      targetDoc.context = {
        ...(targetDoc.context || {}),
        ...context,
      };
    }
    if (themeCall?.args?.theme) {
      targetDoc.context = {
        ...(targetDoc.context || {}),
        palette: themeCall.args.theme,
      };
    }
    targetDoc.messages.push(userMsg, assistantMsg);
    targetDoc.messages = pruneSessionMessages(targetDoc.messages);
    targetDoc.lastMessageAt = new Date();
    await targetDoc.save();
    return targetDoc;
  };

  try {
    session = await applyMessagesAndSave(session);
  } catch (err) {
    if (err?.name === "VersionError") {
      const latest = await findOrCreateUserSession(user, sessionId);
      session = await applyMessagesAndSave(latest);
    } else {
      throw err;
    }
  }

  return {
    ...serializeSession(session),
    availableTools: GEMINI_FUNCTION_DECLARATIONS,
    pipelineImplemented: Boolean(agentResult.implemented),
    timedOut: Boolean(agentResult.timedOut),
    brainUnavailable: Boolean(agentResult.brainUnavailable),
    processingError: Boolean(agentResult.processingError),
    blocked: false,
    toolCalls,
    dataMutated: Boolean(agentResult.dataMutated),
    ...(toolCalls[0] ? { toolCall: toolCalls[0] } : {}),
    reply: {
      text: replyContent,
      mood: replyMood,
      ...(replyPayload.link?.to ? { link: replyPayload.link } : {}),
      ...(Array.isArray(replyPayload.links) && replyPayload.links.length > 0
        ? { links: replyPayload.links }
        : {}),
    },
  };
};

// Backwards-compatible route handlers
const confirmPendingToolCall = async ({ user, sessionId }) => {
  let session = await findOrCreateUserSession(user, sessionId);
  return {
    ...serializeSession(session),
    pipelineImplemented: true,
    reply: { text: "Action completed.", mood: "ok" },
  };
};

const revertToolActionSnapshot = async ({ user, sessionId }) => {
  let session = await findOrCreateUserSession(user, sessionId);
  return {
    ...serializeSession(session),
    pipelineImplemented: true,
    reply: { text: "You can ask me directly to undo or change anything.", mood: "plain" },
  };
};

const restoreChatBackup = async ({ user, sessionId }) => {
  let session = await findOrCreateUserSession(user, sessionId);
  return serializeSession(session);
};

module.exports = {
  MAX_MESSAGES_PER_ROLE,
  MAX_CONTEXT_WINDOW,
  buildChatEntries,
  serializeSession,
  getSession,
  processAssistantRequest,
  confirmPendingToolCall,
  revertToolActionSnapshot,
  restoreChatBackup,
};
