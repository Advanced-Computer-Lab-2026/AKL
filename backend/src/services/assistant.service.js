/**
 * @file assistant.service.js
 * @description Orchestrates persistent MongoDB AI assistant sessions (`AssistantSession`)
 * across all 8 pipeline stages:
 *   1. Receives input message
 *   2. Persists a pre-turn `chatBackup` copy and auto-recovers on corruption
 *   3. Sanitizes message, checks roles, and filters profanity
 *   4. Routes through the Tool-Router Subagent
 *   5. Stores pre-change `actionSnapshots` for abnormal rollback & "Revert changes"
 *   6. Invokes the Main Agent to produce `toolCalls` and `reply`
 *   7. Gates `danger: true` tools behind user confirmation popups
 *   8. Trims conversation context to 5 user + 5 assistant messages (10 total)
 */

const { AssistantSession } = require("../models");
const { AssistantMessageRole } = require("../models/enums");
const AppError = require("../utils/AppError");
const {
  BRAIN_OFFLINE_MESSAGE,
  PROCESSING_ERROR_MESSAGE,
  createChatBackupCopy,
  restoreSessionFromChatBackup,
  runAssistantPipeline,
} = require("./assistantPipeline.service");
const {
  authorizeAndValidateToolCall,
  buildConfirmationPrompt,
  getAssistantTool,
  getToolsForRole,
} = require("./assistantTools.service");

const {
  MAX_MESSAGES_PER_ROLE,
  MAX_CONTEXT_WINDOW,
  pruneSessionMessages,
} = AssistantSession;

/**
 * Builds reversible metadata (`{ snapshotId, toolName, kind, beforeState, reverted }`)
 * for an assistant message if it carries a Stage 5 action snapshot.
 */
const resolveRevertInfo = (msgMetadata, snapshotsById) => {
  const rawRevert = msgMetadata?.revert;
  if (!rawRevert?.snapshotId) return undefined;
  const liveSnap = snapshotsById.get(rawRevert.snapshotId);
  return {
    snapshotId: rawRevert.snapshotId,
    toolName: rawRevert.toolName,
    kind: rawRevert.kind,
    beforeState: liveSnap?.beforeState ?? rawRevert.beforeState ?? {},
    reverted: liveSnap ? liveSnap.status === "REVERTED" : Boolean(rawRevert.reverted),
  };
};

/**
 * Pairs sequential USER and ASSISTANT messages into frontend `ChatEntry` items
 * (`{ id, question, reply: { text, mood, link, revert } }`).
 */
const buildChatEntries = (messages = [], actionSnapshots = []) => {
  const snapshotsById = new Map(
    (actionSnapshots || []).map((s) => [s.snapshotId, s]),
  );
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
      const revert = resolveRevertInfo(msg.metadata, snapshotsById);
      entries.push({
        id: entries.length + 1,
        question: pendingQuestion,
        reply: {
          text: msg.content,
          mood: msg.mood || "plain",
          ...(msg.link?.to
            ? { link: { label: msg.link.label, to: msg.link.to } }
            : {}),
          ...(revert ? { revert } : {}),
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
  const snapshots = session.actionSnapshots || [];
  return {
    sessionId: session.sessionId,
    userId: String(session.user),
    title: session.title || "",
    maxMessagesPerRole: MAX_MESSAGES_PER_ROLE,
    maxContextWindow: MAX_CONTEXT_WINDOW,
    hasChatBackup: Boolean(session.chatBackup),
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
    entries: buildChatEntries(pruned, snapshots),
    actionSnapshots: snapshots.map((s) => ({
      snapshotId: s.snapshotId,
      callId: s.callId,
      toolName: s.toolName,
      kind: s.kind,
      beforeState: s.beforeState,
      afterState: s.afterState,
      status: s.status,
      createdAt: s.createdAt,
      ...(s.revertedAt ? { revertedAt: s.revertedAt } : {}),
    })),
    context: session.context ?? {},
    pendingToolCall: session.pendingToolCall ?? null,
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
  return {
    ...serializeSession(session),
    availableTools: getToolsForRole(user?.role),
  };
};

/**
 * Stage 7: Evaluates and executes (or defers for confirmation) a staged tool call.
 * Wraps `BACKEND` tool execution in an automatic Stage 5 rollback guard so abnormal
 * mid-execution errors restore `beforeState`.
 */
const executeOrGateStagedTool = async ({
  user,
  session,
  stagedItem,
  defaultReply,
}) => {
  const { tool, args, callId, snapshotId, beforeState } = stagedItem;
  const confirmation = tool.danger ? buildConfirmationPrompt(tool, args) : null;

  // Persist Stage 5 snapshot on the session for reversible/mutating tools
  if (!tool.readOnly) {
    session.actionSnapshots.push({
      snapshotId,
      callId,
      toolName: tool.name,
      kind: tool.kind,
      args,
      beforeState,
      afterState: args,
      status: tool.danger ? "CAPTURED" : "APPLIED",
      createdAt: new Date(),
    });
  }

  if (tool.kind === "FRONTEND") {
    const toolCallDescriptor = {
      callId,
      snapshotId,
      toolName: tool.name,
      args,
      beforeState,
      roles: [...tool.roles],
      danger: tool.danger,
      kind: "FRONTEND",
      readOnly: Boolean(tool.readOnly),
      ...(confirmation ? { confirmation } : {}),
    };

    if (tool.danger) {
      return {
        toolCall: toolCallDescriptor,
        toolResult: null,
        revertInfo: null,
        dataMutated: false,
        replyPayload: {
          content: confirmation.description,
          mood: "plain",
          metadata: {
            toolCall: toolCallDescriptor,
            awaitingConfirmation: true,
          },
        },
      };
    }

    const revertInfo = {
      snapshotId,
      toolName: tool.name,
      kind: "FRONTEND",
      beforeState,
      reverted: false,
    };

    return {
      toolCall: toolCallDescriptor,
      toolResult: null,
      revertInfo,
      dataMutated: false,
      replyPayload: {
        ...defaultReply,
        metadata: {
          ...(defaultReply.metadata || {}),
          toolCall: toolCallDescriptor,
          revert: revertInfo,
        },
      },
    };
  }

  // BACKEND tool with `danger: true` -> defer until user confirms in popup
  if (tool.danger) {
    const pending = {
      callId,
      snapshotId,
      toolName: tool.name,
      args,
      roles: [...tool.roles],
      danger: true,
      kind: "BACKEND",
      confirmation,
      createdAt: new Date(),
    };
    session.pendingToolCall = pending;

    return {
      toolCall: pending,
      toolResult: null,
      revertInfo: null,
      dataMutated: false,
      replyPayload: {
        content: `Please confirm before I proceed: ${confirmation.description}`,
        mood: "plain",
        metadata: { pendingToolCall: pending },
      },
    };
  }

  // BACKEND tool with `danger: false`: reuse pre-executed read-only output if already fetched for Main Agent
  let executionOutput = null;
  if (stagedItem.usedByMainAgent) {
    executionOutput = stagedItem.preExecutedResult ?? null;
  } else if (typeof tool.execute === "function") {
    try {
      executionOutput = await tool.execute({
        user,
        args,
        beforeState,
        sessionContext: session.context,
      });
    } catch (execErr) {
      const snapDoc = session.actionSnapshots.find(
        (s) => s.snapshotId === snapshotId,
      );
      if (snapDoc) snapDoc.status = "ROLLED_BACK";
      if (typeof tool.revertSnapshot === "function") {
        try {
          await tool.revertSnapshot({
            user,
            beforeState,
            args,
            sessionContext: session.context,
          });
        } catch {
          // Preserve original error
        }
      }
      throw execErr;
    }
  }

  const toolCallDescriptor = {
    callId,
    snapshotId,
    toolName: tool.name,
    args,
    beforeState,
    roles: [...tool.roles],
    danger: false,
    kind: "BACKEND",
    readOnly: Boolean(tool.readOnly),
  };

  const revertInfo =
    !tool.readOnly && typeof tool.revertSnapshot === "function"
      ? {
          snapshotId,
          toolName: tool.name,
          kind: "BACKEND",
          beforeState,
          reverted: false,
        }
      : null;

  const content = stagedItem.usedByMainAgent
    ? defaultReply.content || executionOutput?.replyText || "Done!"
    : executionOutput?.replyText || defaultReply.content || "Done!";
  const mood = stagedItem.usedByMainAgent
    ? defaultReply.mood || executionOutput?.mood || "ok"
    : executionOutput?.mood || defaultReply.mood || "ok";

  return {
    toolCall: toolCallDescriptor,
    toolResult: executionOutput,
    revertInfo,
    dataMutated: !tool.readOnly && !stagedItem.preExecutionFailed,
    replyPayload: {
      content,
      mood,
      ...(executionOutput?.link || defaultReply.link
        ? { link: executionOutput?.link || defaultReply.link }
        : {}),
      metadata: {
        ...(defaultReply.metadata || {}),
        toolCall: toolCallDescriptor,
        toolResult: executionOutput,
        ...(revertInfo ? { revert: revertInfo } : {}),
      },
    },
  };
};

/**
 * Full 8-stage `POST /api/assistant` handler.
 */
const processAssistantRequest = async ({
  user,
  sessionId,
  message,
  context,
}) => {
  // Stage 1: Receive input message & load/create session
  const session = await findOrCreateUserSession(user, sessionId);
  const availableTools = getToolsForRole(user?.role);

  const trimmedMessage = typeof message === "string" ? message.trim() : "";
  if (!trimmedMessage) {
    if (context && typeof context === "object") {
      session.context = { ...(session.context || {}), ...context };
      await session.save();
    }
    return {
      ...serializeSession(session),
      availableTools,
    };
  }

  // Stage 2: Persist a backup copy of the chat prior to turn processing
  session.chatBackup = createChatBackupCopy(session);
  await session.save();

  try {
    if (context && typeof context === "object") {
      // Merge non-privileged UI state (e.g. pathname, palette), keeping verified `user.role`
      session.context = {
        ...(session.context || {}),
        ...context,
      };
    }

    const preTurnContextWindow = pruneSessionMessages(session.messages).map(
      (m) => ({
        role: m.role === AssistantMessageRole.USER ? "user" : "assistant",
        content: m.content,
      }),
    );

    // Stages 3, 4, 5, 6: Sanitize -> Subagent -> Snapshots -> Main Agent
    const pipelineResult = await runAssistantPipeline({
      user,
      session,
      message: trimmedMessage,
      requestContext: context,
      contextWindow: preTurnContextWindow,
    });

    if (!session.title && !pipelineResult.blocked) {
      session.title = pipelineResult.sanitizedMessage.slice(0, 120);
    }

    session.messages.push({
      role: AssistantMessageRole.USER,
      content: pipelineResult.sanitizedMessage,
      createdAt: new Date(),
    });

    let replyPayload = pipelineResult.reply || {
      content: pipelineResult.brainUnavailable
        ? BRAIN_OFFLINE_MESSAGE
        : PROCESSING_ERROR_MESSAGE,
      mood: "bad",
    };
    const dispatchedToolCalls = [];
    let primaryToolResult = null;
    let primaryRevert = null;
    let dataMutated = false;

    // Stage 7: Gate dangerous tools behind confirmation or execute safe tools
    for (const stagedItem of pipelineResult.stagedTools || []) {
      const dispatched = await executeOrGateStagedTool({
        user,
        session,
        stagedItem,
        defaultReply: replyPayload,
      });
      dispatchedToolCalls.push(dispatched.toolCall);
      if (dispatched.dataMutated) dataMutated = true;
      if (dispatched.toolResult !== null) {
        primaryToolResult = dispatched.toolResult;
      }
      if (dispatched.revertInfo) {
        primaryRevert = dispatched.revertInfo;
      }
      replyPayload = dispatched.replyPayload;
    }

    // Keep session.context.palette synchronized after non-dangerous `change_theme`
    if (
      dispatchedToolCalls[0]?.toolName === "change_theme" &&
      !dispatchedToolCalls[0].danger &&
      dispatchedToolCalls[0].args?.theme
    ) {
      session.context = {
        ...(session.context || {}),
        palette: dispatchedToolCalls[0].args.theme,
      };
    }

    const fallbackText = pipelineResult.brainUnavailable
      ? BRAIN_OFFLINE_MESSAGE
      : PROCESSING_ERROR_MESSAGE;

    session.messages.push({
      role: AssistantMessageRole.ASSISTANT,
      content: replyPayload.content || fallbackText,
      mood: replyPayload.mood || "plain",
      ...(replyPayload.link?.to ? { link: replyPayload.link } : {}),
      ...(replyPayload.metadata !== undefined
        ? { metadata: replyPayload.metadata }
        : {}),
      createdAt: new Date(),
    });

    // Stage 8: Trim context to ensure <= 5 USER and <= 5 ASSISTANT messages (10 total)
    session.messages = pruneSessionMessages(session.messages);
    session.lastMessageAt = new Date();
    await session.save();

    return {
      ...serializeSession(session),
      availableTools,
      pipelineImplemented: Boolean(pipelineResult.implemented),
      timedOut: Boolean(pipelineResult.timedOut),
      brainUnavailable: Boolean(pipelineResult.brainUnavailable),
      processingError: Boolean(pipelineResult.processingError),
      blocked: Boolean(pipelineResult.blocked),
      ...(pipelineResult.blockedReason
        ? { blockedReason: pipelineResult.blockedReason }
        : {}),
      ...(pipelineResult.subagent ? { subagent: pipelineResult.subagent } : {}),
      toolCalls: dispatchedToolCalls,
      dataMutated,
      ...(dispatchedToolCalls[0] ? { toolCall: dispatchedToolCalls[0] } : {}),
      ...(primaryToolResult !== null ? { toolResult: primaryToolResult } : {}),
      reply: {
        text: replyPayload.content || fallbackText,
        mood: replyPayload.mood || "plain",
        ...(replyPayload.link?.to ? { link: replyPayload.link } : {}),
        ...(primaryRevert ? { revert: primaryRevert } : {}),
      },
    };
  } catch (err) {
    // Stage 2 Recovery: On unexpected corruption/errors, restore chat from backup
    if (!(err instanceof AppError)) {
      restoreSessionFromChatBackup(session);
      await session.save().catch(() => {});
    }
    throw err;
  }
};

/**
 * Stage 7 Confirmation Handler: Confirms or cancels a pending `danger: true`
 * backend tool call, with Stage 5 abnormal-error rollback and Stage 8 trimming.
 */
const confirmPendingToolCall = async ({
  user,
  sessionId,
  callId,
  confirmed,
}) => {
  const session = await findOrCreateUserSession(user, sessionId);
  const pending = session.pendingToolCall;

  if (!pending || pending.callId !== callId) {
    throw new AppError(
      "No matching pending action awaiting confirmation.",
      404,
      "PENDING_TOOL_CALL_NOT_FOUND",
    );
  }

  session.pendingToolCall = null;
  const snapDoc = pending.snapshotId
    ? session.actionSnapshots.find((s) => s.snapshotId === pending.snapshotId)
    : null;

  if (!confirmed) {
    if (snapDoc) snapDoc.status = "ROLLED_BACK";
    const cancelReply = {
      content: "Okay, I cancelled that action.",
      mood: "plain",
    };
    session.messages.push({
      role: AssistantMessageRole.ASSISTANT,
      content: cancelReply.content,
      mood: cancelReply.mood,
      metadata: { cancelledCallId: callId, toolName: pending.toolName },
      createdAt: new Date(),
    });
    session.messages = pruneSessionMessages(session.messages);
    session.lastMessageAt = new Date();
    await session.save();

    return {
      ...serializeSession(session),
      pipelineImplemented: true,
      confirmed: false,
      reply: { text: cancelReply.content, mood: cancelReply.mood },
    };
  }

  const { tool, args } = authorizeAndValidateToolCall(
    user,
    pending.toolName,
    pending.args,
  );
  const beforeState = snapDoc?.beforeState ?? {};

  let executionOutput = null;
  if (typeof tool.execute === "function") {
    try {
      executionOutput = await tool.execute({ user, args, beforeState });
    } catch (execErr) {
      if (snapDoc) snapDoc.status = "ROLLED_BACK";
      if (typeof tool.revertSnapshot === "function") {
        await tool
          .revertSnapshot({
            user,
            beforeState,
            args,
            sessionContext: session.context,
          })
          .catch(() => {});
      }
      await session.save().catch(() => {});
      throw execErr;
    }
  }

  if (snapDoc) snapDoc.status = "APPLIED";

  const revertInfo =
    snapDoc && typeof tool.revertSnapshot === "function"
      ? {
          snapshotId: snapDoc.snapshotId,
          toolName: tool.name,
          kind: tool.kind,
          beforeState,
          reverted: false,
        }
      : null;

  const replyText =
    executionOutput?.replyText || `Confirmed and completed ${tool.name}.`;
  const replyMood = executionOutput?.mood || "ok";

  session.messages.push({
    role: AssistantMessageRole.ASSISTANT,
    content: replyText,
    mood: replyMood,
    ...(executionOutput?.link ? { link: executionOutput.link } : {}),
    metadata: {
      confirmedCallId: callId,
      toolName: tool.name,
      toolResult: executionOutput,
      ...(revertInfo ? { revert: revertInfo } : {}),
    },
    createdAt: new Date(),
  });
  session.messages = pruneSessionMessages(session.messages);
  session.lastMessageAt = new Date();
  await session.save();

  return {
    ...serializeSession(session),
    pipelineImplemented: true,
    confirmed: true,
    dataMutated: tool.kind === "BACKEND" && !tool.readOnly,
    toolResult: executionOutput,
    reply: {
      text: replyText,
      mood: replyMood,
      ...(executionOutput?.link ? { link: executionOutput.link } : {}),
      ...(revertInfo ? { revert: revertInfo } : {}),
    },
  };
};

/**
 * Stage 5 "Revert changes" Handler: Restores pre-change data from an
 * `actionSnapshot` (`beforeState`) when the user clicks "Revert changes".
 */
const revertToolActionSnapshot = async ({ user, sessionId, snapshotId }) => {
  const session = await findOrCreateUserSession(user, sessionId);
  const snapDoc = (session.actionSnapshots || []).find(
    (s) => s.snapshotId === snapshotId,
  );

  if (!snapDoc) {
    throw new AppError(
      "Snapshot not found for this session.",
      404,
      "ASSISTANT_SNAPSHOT_NOT_FOUND",
    );
  }
  if (snapDoc.status === "REVERTED") {
    throw new AppError(
      "These changes have already been reverted.",
      409,
      "ASSISTANT_SNAPSHOT_ALREADY_REVERTED",
    );
  }

  const tool = getAssistantTool(snapDoc.toolName);
  if (tool) {
    authorizeAndValidateToolCall(user, tool.name, snapDoc.args);
  }

  let revertOutput = null;
  if (tool && typeof tool.revertSnapshot === "function") {
    revertOutput = await tool.revertSnapshot({
      user,
      beforeState: snapDoc.beforeState,
      args: snapDoc.args,
      sessionContext: session.context,
    });
  }

  snapDoc.status = "REVERTED";
  snapDoc.revertedAt = new Date();

  if (
    snapDoc.toolName === "change_theme" &&
    snapDoc.beforeState?.theme
  ) {
    session.context = {
      ...(session.context || {}),
      palette: snapDoc.beforeState.theme,
    };
  }

  const replyText =
    revertOutput?.replyText || "Reverted the changes back to their previous state.";
  const replyMood = revertOutput?.mood || "ok";

  session.messages.push({
    role: AssistantMessageRole.ASSISTANT,
    content: replyText,
    mood: replyMood,
    metadata: {
      revertedSnapshotId: snapshotId,
      toolName: snapDoc.toolName,
    },
    createdAt: new Date(),
  });

  // Stage 8: Keep context trimmed to 5 user + 5 assistant (10 total)
  session.messages = pruneSessionMessages(session.messages);
  session.lastMessageAt = new Date();
  await session.save();

  return {
    ...serializeSession(session),
    pipelineImplemented: true,
    dataMutated: snapDoc.kind === "BACKEND",
    revertedSnapshot: {
      snapshotId: snapDoc.snapshotId,
      toolName: snapDoc.toolName,
      kind: snapDoc.kind,
      beforeState: snapDoc.beforeState,
      status: snapDoc.status,
    },
    ...(snapDoc.kind === "FRONTEND"
      ? {
          revertToolCall: {
            callId: snapDoc.callId,
            snapshotId: snapDoc.snapshotId,
            toolName: snapDoc.toolName,
            args: revertOutput?.restoredArgs ?? snapDoc.beforeState ?? {},
            roles: tool ? [...tool.roles] : [],
            danger: false,
            kind: "FRONTEND",
          },
        }
      : {}),
    reply: {
      text: replyText,
      mood: replyMood,
    },
  };
};

/**
 * Explicit endpoint helper to restore a session from its Stage 2 `chatBackup`.
 */
const restoreChatBackup = async ({ user, sessionId }) => {
  const session = await findOrCreateUserSession(user, sessionId);
  if (!restoreSessionFromChatBackup(session)) {
    throw new AppError(
      "No chat backup available for this session.",
      404,
      "ASSISTANT_BACKUP_NOT_FOUND",
    );
  }
  session.messages = pruneSessionMessages(session.messages);
  await session.save();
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
