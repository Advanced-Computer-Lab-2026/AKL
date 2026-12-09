/**
 * @file assistantPipeline.service.js
 * @description Implements the 8-stage AI assistant (`No'ta`) pipeline:
 *   1. Take in an input message
 *   2. Create a backup copy of the chat in case of corruption (handled with `createChatBackupCopy`)
 *   3. Sanitize the message, verifying user role integrity and filtering profanity/abuse
 *   4. Send to the Tool-Router Subagent (`runToolRouterSubagent`) to determine required website tools
 *   5. Capture a pre-change backup snapshot (`captureToolSnapshots`) for every required tool
 *   6. Send selected tools + sanitized message to the Main Agent (`runMainAssistantAgent`)
 *      to produce both `toolCalls` and `reply`
 *   7. Gate `danger: true` tools behind a confirmation box (`assistant.service.js`)
 *   8. Trim stored context to 5 user + 5 assistant messages = 10 total (`assistant.service.js`)
 */

const { randomUUID } = require("node:crypto");
const env = require("../config/env");
const { Role, StudentType } = require("../models/enums");
const AppError = require("../utils/AppError");
const {
  authorizeAndValidateToolCall,
  canRoleUseTool,
  getAllRegisteredTools,
  getAssistantTool,
  getToolsForRole,
  PALETTE_LABELS,
} = require("./assistantTools.service");

const BRAIN_OFFLINE_MESSAGE =
  "I can't connect to my brain right now, please wait a moment";

const PROFANITY_REJECTION_MESSAGE =
  "Please keep our conversation respectful and free of profanity so I can help you.";

const ROLE_FORBIDDEN_MESSAGE =
  "Your account role does not have permission to perform that action.";

/**
 * Word-bounded profanity patterns. Uses strict `\b...\b` boundaries so common
 * academic terms ("class", "pass", "assessment", "assistant", "title") never false-match.
 */
const PROFANITY_WORDS = [
  "fuck",
  "fucking",
  "fucker",
  "fucked",
  "shit",
  "shitty",
  "bullshit",
  "bitch",
  "bitches",
  "bastard",
  "asshole",
  "dickhead",
  "motherfucker",
  "cunt",
  "slut",
  "whore",
  "damn you",
  "stfu",
  "wtf",
];

const PROFANITY_REGEX = new RegExp(
  `\\b(${PROFANITY_WORDS.map((w) => w.replace(/\s+/g, "\\s+")).join("|")})\\b`,
  "i",
);

const VALID_ROLES = new Set(Object.values(Role));
const VALID_STUDENT_TYPES = new Set(Object.values(StudentType));

/* ============================================================================
 * STAGE 2: Chat Backup & Corruption Recovery Helpers
 * ========================================================================== */

/**
 * Deep-clones the current session state into `session.chatBackup` prior to turn
 * mutation so any mid-pipeline corruption can roll back cleanly.
 */
const createChatBackupCopy = (session) => {
  const plainMessages = (session.messages || []).map((m) =>
    typeof m.toObject === "function" ? m.toObject() : { ...m },
  );
  const plainPending = session.pendingToolCall
    ? typeof session.pendingToolCall.toObject === "function"
      ? session.pendingToolCall.toObject()
      : { ...session.pendingToolCall }
    : null;
  const plainContext =
    session.context && typeof session.context === "object"
      ? JSON.parse(JSON.stringify(session.context))
      : {};

  return {
    title: session.title || "",
    messages: plainMessages,
    context: plainContext,
    pendingToolCall: plainPending,
    lastMessageAt: session.lastMessageAt || new Date(),
    backedUpAt: new Date(),
  };
};

/**
 * Restores `session` fields from `session.chatBackup` if corruption occurs.
 */
const restoreSessionFromChatBackup = (session) => {
  if (!session?.chatBackup) return false;
  const backup = session.chatBackup;
  session.title = backup.title || "";
  session.messages = (backup.messages || []).map((m) =>
    typeof m.toObject === "function" ? m.toObject() : { ...m },
  );
  session.context =
    backup.context && typeof backup.context === "object"
      ? JSON.parse(JSON.stringify(backup.context))
      : {};
  session.pendingToolCall = backup.pendingToolCall || null;
  session.lastMessageAt = backup.lastMessageAt || new Date();
  return true;
};

/* ============================================================================
 * STAGE 3: Input Sanitization, Role Verification & Profanity Filtering
 * ========================================================================== */

/**
 * Strips control bytes, HTML/script tags, and excessive whitespace, verifies that
 * the authenticated user's role (and any client-sent `requestContext.role`) is
 * valid and non-spoofed, and blocks profanity/abusive inputs.
 *
 * @param {Object} params
 * @param {Object} params.user
 * @param {string} params.rawMessage
 * @param {Record<string, unknown>} [params.requestContext]
 */
const sanitizeAndValidateInput = ({ user, rawMessage, requestContext = {} }) => {
  // 1. Verify authenticated user & role integrity
  if (!user || !user._id || user.isActive === false) {
    throw new AppError(
      "Active authenticated user is required.",
      403,
      "ASSISTANT_USER_INACTIVE",
    );
  }
  if (!VALID_ROLES.has(user.role)) {
    throw new AppError(
      "Invalid user role for assistant session.",
      403,
      "ASSISTANT_INVALID_ROLE",
    );
  }
  if (
    user.role === Role.STUDENT &&
    user.studentProfile?.studentType &&
    !VALID_STUDENT_TYPES.has(user.studentProfile.studentType)
  ) {
    throw new AppError(
      "Invalid student profile type.",
      403,
      "ASSISTANT_INVALID_ROLE",
    );
  }
  // Prevent client context from spoofing a different role than the authenticated JWT user
  if (
    requestContext &&
    typeof requestContext.role === "string" &&
    requestContext.role !== user.role
  ) {
    throw new AppError(
      "Context role does not match authenticated user role.",
      403,
      "ASSISTANT_ROLE_MISMATCH",
    );
  }

  // 2. Sanitize text: strip control characters, script/HTML tags, and collapse whitespace
  const withoutControl = String(rawMessage ?? "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, " ")
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, " ")
    .replace(/<\/?[a-z][^>]*>/gi, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!withoutControl) {
    throw new AppError(
      "Message cannot be empty after sanitization.",
      400,
      "VALIDATION_ERROR",
    );
  }

  // 3. Profanity check
  if (PROFANITY_REGEX.test(withoutControl)) {
    return {
      ok: false,
      blockedReason: "PROFANITY",
      sanitizedMessage: "[message filtered]",
      reply: {
        content: PROFANITY_REJECTION_MESSAGE,
        mood: "bad",
        metadata: { blockedReason: "PROFANITY" },
      },
    };
  }

  return {
    ok: true,
    blockedReason: null,
    sanitizedMessage: withoutControl,
  };
};

/* ============================================================================
 * STAGE 4: Tool-Router Subagent
 * ========================================================================== */

/**
 * Parses a natural-language theme change request into one of the 4 Jadwal palettes
 * (`espresso`, `light`, `sage`, `dark`), or `"ASK_WHICH"` when the user asked to
 * change the theme without naming one. Returns `null` if unrelated to themes.
 */
const matchThemeIntent = (message, context = {}) => {
  const q = String(message || "").trim().toLowerCase();
  if (!q) return null;

  const mentionsThemeWord =
    /\b(theme|palette|mode|appearance|colou?r\s*scheme|sidebar\s*colou?r)\b/.test(
      q,
    );
  const mentionsSwitchVerb =
    /\b(change|switch|set|turn|make|use|enable|activate|apply|toggle|reset)\b/.test(
      q,
    );

  if (/\btoggle\s+dark(\s+mode|\s+theme)?\b/.test(q)) {
    return context?.palette === "dark" ? "espresso" : "dark";
  }

  if (mentionsThemeWord || mentionsSwitchVerb) {
    if (/\b(dark|night)\b/.test(q)) return "dark";
    if (/\b(sage|green)\b/.test(q)) return "sage";
    if (/\b(light|cream|day)\b/.test(q)) return "light";
    if (/\b(espresso|default|brown|original)\b/.test(q)) return "espresso";
  }

  if (mentionsThemeWord && mentionsSwitchVerb) {
    return "ASK_WHICH";
  }

  return null;
};

/**
 * Optional Gemini JSON helper used when `GEMINI_API_KEY` is configured.
 */
const callGeminiJson = async (systemInstruction, userPrompt) => {
  if (!env.geminiApiKey || typeof fetch !== "function") return null;
  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(env.geminiModel)}:generateContent?key=${encodeURIComponent(env.geminiApiKey)}`;
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemInstruction }] },
        contents: [{ role: "user", parts: [{ text: userPrompt }] }],
        generationConfig: {
          responseMimeType: "application/json",
          temperature: 0.1,
        },
      }),
    });
    if (!response.ok) return null;
    const payload = await response.json();
    const rawText = payload?.candidates?.[0]?.content?.parts?.[0]?.text;
    return rawText ? JSON.parse(rawText) : null;
  } catch {
    return null;
  }
};

/**
 * Stage 4 Subagent: Determines whether website tools are required for the sanitized
 * message, checks whether a requested tool is forbidden for the user's role, and
 * forwards the selected tools + candidate arguments to the Main Agent.
 */
const runToolRouterSubagent = async ({
  user,
  sanitizedMessage,
  contextWindow = [],
  sessionContext = {},
}) => {
  const allTools = getAllRegisteredTools();
  const allowedTools = getToolsForRole(user.role);
  const allowedNames = new Set(allowedTools.map((t) => t.name));

  // 1. Check custom `matchIntent` on all registered tools first (also catches role-forbidden tool intents!)
  const candidateCalls = [];
  for (const tool of allTools) {
    if (typeof tool.matchIntent === "function") {
      const match = tool.matchIntent(sanitizedMessage, sessionContext);
      if (match?.matched) {
        if (!canRoleUseTool(tool, user.role)) {
          return {
            requiresTools: false,
            forbiddenToolName: tool.name,
            selectedTools: [],
            candidateCalls: [],
            clarificationPrompt: null,
          };
        }
        candidateCalls.push({
          toolName: tool.name,
          args: match.args ?? {},
        });
      }
    }
  }

  // 2. Built-in `change_theme` routing
  const changeThemeDef = getAssistantTool("change_theme");
  if (changeThemeDef) {
    let themeIntent = matchThemeIntent(sanitizedMessage, sessionContext);

    if (!themeIntent && contextWindow.length >= 2) {
      const prevAssistant = [...contextWindow]
        .slice(0, -1)
        .reverse()
        .find((m) => m.role === "assistant");
      if (
        prevAssistant &&
        /which theme would you like/i.test(prevAssistant.content)
      ) {
        const bare = sanitizedMessage.toLowerCase();
        if (/^(dark|dark mode|night)$/.test(bare)) themeIntent = "dark";
        else if (/^(sage|sage sidebar|green)$/.test(bare)) themeIntent = "sage";
        else if (/^(light|light mode|light sidebar|cream)$/.test(bare))
          themeIntent = "light";
        else if (/^(espresso|espresso sidebar|default|brown)$/.test(bare))
          themeIntent = "espresso";
      }
    }

    if (themeIntent) {
      if (!allowedNames.has("change_theme")) {
        return {
          requiresTools: false,
          forbiddenToolName: "change_theme",
          selectedTools: [],
          candidateCalls: [],
          clarificationPrompt: null,
        };
      }
      if (themeIntent === "ASK_WHICH") {
        return {
          requiresTools: false,
          forbiddenToolName: null,
          selectedTools: allowedTools.filter((t) => t.name === "change_theme"),
          candidateCalls: [],
          clarificationPrompt:
            "Which theme would you like? You can choose Espresso, Light, Sage, or Dark mode.",
        };
      }
      candidateCalls.push({
        toolName: "change_theme",
        args: { theme: themeIntent },
      });
    }
  }

  // 3. Detect explicit privilege-escalation prompts from non-admin roles (e.g. Student trying to disable accounts)
  if (
    user.role !== Role.ADMINISTRATOR &&
    /\b(disable|deactivate|suspend|ban)\b.*\b(account|user|student)\b/i.test(
      sanitizedMessage,
    )
  ) {
    return {
      requiresTools: false,
      forbiddenToolName: "set_student_account_status",
      selectedTools: [],
      candidateCalls: [],
      clarificationPrompt: null,
    };
  }

  // 4. Optional LLM subagent routing when GEMINI_API_KEY is configured and no deterministic match fired
  if (candidateCalls.length === 0 && env.geminiApiKey && allowedTools.length > 0) {
    const llmDecision = await callGeminiJson(
      "You are a tool-routing subagent for Jadwal. Decide if any provided website tool is required for the user's message. Populate `args` strictly matching each tool's `parameters` JSON schema, using `activeContext` (such as `studentId` or `pathname`) when the user refers to the currently viewed page or student. Respond strictly with JSON: {\"requiresTools\": boolean, \"calls\": [{\"toolName\": string, \"args\": object}]} using only the listed tools.",
      JSON.stringify({
        role: user.role,
        activeContext: sessionContext,
        tools: allowedTools,
        contextWindow,
        message: sanitizedMessage,
      }),
    );
    if (
      llmDecision?.requiresTools &&
      Array.isArray(llmDecision.calls) &&
      llmDecision.calls.length > 0
    ) {
      for (const c of llmDecision.calls) {
        if (c?.toolName && allowedNames.has(c.toolName)) {
          candidateCalls.push({
            toolName: c.toolName,
            args: c.args && typeof c.args === "object" ? c.args : {},
          });
        }
      }
    }
  }

  const selectedNames = new Set(candidateCalls.map((c) => c.toolName));
  return {
    requiresTools: candidateCalls.length > 0,
    forbiddenToolName: null,
    selectedTools: allowedTools.filter((t) => selectedNames.has(t.name)),
    candidateCalls,
    clarificationPrompt: null,
  };
};

/* ============================================================================
 * STAGE 5: Pre-Tool Backup Snapshots (For Abnormal Rollback & "Revert changes")
 * ========================================================================== */

/**
 * Captures a pre-mutation backup snapshot (`beforeState`) for every tool selected
 * by the subagent before the main agent / executor mutates any state.
 */
const captureToolSnapshots = async ({
  user,
  candidateCalls = [],
  sessionContext = {},
}) => {
  const staged = [];
  for (const call of candidateCalls) {
    const { tool, args } = authorizeAndValidateToolCall(
      user,
      call.toolName,
      call.args,
    );
    const beforeState =
      !tool.readOnly && typeof tool.captureSnapshot === "function"
        ? await tool.captureSnapshot({ user, args, sessionContext })
        : {};
    staged.push({
      snapshotId: randomUUID(),
      callId: randomUUID(),
      tool,
      toolName: tool.name,
      kind: tool.kind,
      readOnly: Boolean(tool.readOnly),
      args,
      beforeState: beforeState ?? {},
      afterState: args,
      status: "CAPTURED",
      createdAt: new Date(),
    });
  }
  return staged;
};

/**
 * Pre-executes read-only (`readOnly: true`, `danger: false`, `kind: "BACKEND"`) tools
 * so their live database JSON can feed directly into the Main Agent's response.
 */
const executeReadOnlyTools = async ({
  user,
  stagedTools = [],
  sessionContext = {},
}) => {
  const toolResults = [];
  for (const item of stagedTools) {
    if (
      item.kind !== "BACKEND" ||
      !item.readOnly ||
      item.tool?.danger ||
      typeof item.tool?.execute !== "function"
    ) {
      continue;
    }
    try {
      const output = await item.tool.execute({
        user,
        args: item.args,
        beforeState: item.beforeState,
        sessionContext,
      });
      item.preExecutedResult = output;
      item.usedByMainAgent = true;
      toolResults.push({
        callId: item.callId,
        toolName: item.toolName,
        args: item.args,
        result: output,
      });
    } catch (err) {
      item.preExecutedResult = {
        error: err.message || "Lookup failed.",
        code: err.code || "TOOL_LOOKUP_ERROR",
      };
      item.preExecutionFailed = true;
      item.usedByMainAgent = true;
      toolResults.push({
        callId: item.callId,
        toolName: item.toolName,
        args: item.args,
        error: item.preExecutedResult.error,
      });
    }
  }
  return toolResults;
};

/* ============================================================================
 * STAGE 6: Main Assistant Agent
 * ========================================================================== */

/**
 * Formats read-only tool output when no LLM key is configured or the LLM call fails.
 */
const formatDeterministicReadReply = (toolResults = []) => {
  const first = toolResults[0];
  if (!first) return { content: "Done!", mood: "ok" };
  if (first.error) {
    return { content: first.error, mood: "bad" };
  }
  const result = first.result;
  if (result && typeof result === "object") {
    if (typeof result.replyText === "string" && result.replyText.trim()) {
      return {
        content: result.replyText,
        mood: result.mood || "ok",
        ...(result.link ? { link: result.link } : {}),
      };
    }
    const summaryData = result.data ?? result;
    return {
      content:
        typeof summaryData === "string"
          ? summaryData
          : JSON.stringify(summaryData, null, 2),
      mood: result.mood || "ok",
      ...(result.link ? { link: result.link } : {}),
    };
  }
  return { content: String(result ?? "Done!"), mood: "ok" };
};

/**
 * Stage 6 Main Agent: Receives the sanitized message, active context, and the
 * subagent's selected tools + read-tool data, and replies with `toolCalls` and `reply`.
 */
const runMainAssistantAgent = async ({
  user,
  sanitizedMessage,
  sessionContext = {},
  contextWindow = [],
  subagentDecision,
  stagedTools = [],
  toolResults = [],
}) => {
  if (subagentDecision?.forbiddenToolName) {
    return {
      implemented: true,
      toolCalls: [],
      reply: {
        content: ROLE_FORBIDDEN_MESSAGE,
        mood: "bad",
        metadata: { forbiddenTool: subagentDecision.forbiddenToolName },
      },
    };
  }

  if (subagentDecision?.clarificationPrompt) {
    return {
      implemented: true,
      toolCalls: [],
      reply: {
        content: subagentDecision.clarificationPrompt,
        mood: "plain",
      },
    };
  }

  // Read-only lookup results available -> synthesize natural answer with the fetched data
  if (toolResults.length > 0) {
    if (env.geminiApiKey) {
      const llmReadReply = await callGeminiJson(
        "You are No'ta, the Jadwal university assistant at GUC. Answer the user's question accurately using ONLY the provided `toolResults` and `activeContext` without inventing facts. Respond strictly with JSON: {\"content\": string, \"mood\": \"ok\" | \"plain\" | \"bad\"}.",
        JSON.stringify({
          userRole: user.role,
          userName: user.fullName,
          activeContext: sessionContext,
          contextWindow,
          message: sanitizedMessage,
          toolResults,
        }),
      );
      if (llmReadReply?.content) {
        return {
          implemented: true,
          toolCalls: stagedTools.map((item) => ({
            callId: item.callId,
            snapshotId: item.snapshotId,
            toolName: item.toolName,
            args: item.args,
            readOnly: item.readOnly,
          })),
          reply: {
            content: String(llmReadReply.content),
            mood: ["ok", "bad", "plain"].includes(llmReadReply.mood)
              ? llmReadReply.mood
              : "ok",
          },
        };
      }
    }

    const fallbackReadReply = formatDeterministicReadReply(toolResults);
    return {
      implemented: true,
      toolCalls: stagedTools.map((item) => ({
        callId: item.callId,
        snapshotId: item.snapshotId,
        toolName: item.toolName,
        args: item.args,
        readOnly: item.readOnly,
      })),
      reply: fallbackReadReply,
    };
  }

  if (stagedTools.length > 0) {
    const primary = stagedTools[0];
    let replyContent = `Completed ${primary.toolName}.`;
    if (primary.toolName === "change_theme") {
      const label = PALETTE_LABELS[primary.args.theme] ?? primary.args.theme;
      replyContent = `Switched your theme to ${label}.`;
    }

    return {
      implemented: true,
      toolCalls: stagedTools.map((item) => ({
        callId: item.callId,
        snapshotId: item.snapshotId,
        toolName: item.toolName,
        args: item.args,
        readOnly: item.readOnly,
      })),
      reply: {
        content: replyContent,
        mood: "ok",
      },
    };
  }

  // Optional LLM conversational generation when GEMINI_API_KEY is present
  if (env.geminiApiKey) {
    const llmReply = await callGeminiJson(
      "You are No'ta, the helpful university scheduling & advising assistant for Jadwal at GUC. Keep answers concise and accurate, using `activeContext` when relevant. Respond strictly with JSON: {\"content\": string, \"mood\": \"ok\" | \"plain\" | \"bad\"}.",
      JSON.stringify({
        userRole: user.role,
        userName: user.fullName,
        activeContext: sessionContext,
        contextWindow,
        message: sanitizedMessage,
      }),
    );
    if (llmReply?.content) {
      return {
        implemented: true,
        toolCalls: [],
        reply: {
          content: String(llmReply.content),
          mood: ["ok", "bad", "plain"].includes(llmReply.mood)
            ? llmReply.mood
            : "ok",
        },
      };
    }
  }

  // Default offline fallback when no LLM provider key is configured
  return {
    implemented: false,
    toolCalls: [],
    reply: {
      content: BRAIN_OFFLINE_MESSAGE,
      mood: "bad",
      metadata: { pipelineStatus: "NOT_IMPLEMENTED" },
    },
  };
};

/**
 * Full pipeline runner combining Stages 3, 4, 5, read-only lookup execution,
 * and Stage 6 (called by `assistant.service.js`).
 */
const runAssistantPipeline = async ({
  user,
  session,
  message,
  requestContext = {},
  contextWindow = [],
}) => {
  const sessionContext = session?.context ?? {};

  // Stage 3: Sanitize, verify role, check profanity
  const sanitized = sanitizeAndValidateInput({
    user,
    rawMessage: message,
    requestContext,
  });
  if (!sanitized.ok) {
    return {
      implemented: true,
      blocked: true,
      blockedReason: sanitized.blockedReason,
      sanitizedMessage: sanitized.sanitizedMessage,
      subagent: null,
      stagedTools: [],
      toolCalls: [],
      toolResults: [],
      reply: sanitized.reply,
    };
  }

  // Stage 4: Subagent determines whether website tools are required
  const subagent = await runToolRouterSubagent({
    user,
    sanitizedMessage: sanitized.sanitizedMessage,
    contextWindow,
    sessionContext,
  });

  // Stage 5: Capture pre-change backup snapshot for every required tool
  const stagedTools = subagent.requiresTools
    ? await captureToolSnapshots({
        user,
        candidateCalls: subagent.candidateCalls,
        sessionContext,
      })
    : [];

  // Execute read-only BACKEND tools now so their JSON feeds into the Main Agent
  const toolResults =
    stagedTools.length > 0
      ? await executeReadOnlyTools({ user, stagedTools, sessionContext })
      : [];

  // Stage 6: Main agent processes tools + read results + message and returns toolCalls + reply
  const mainResult = await runMainAssistantAgent({
    user,
    sanitizedMessage: sanitized.sanitizedMessage,
    sessionContext,
    contextWindow,
    subagentDecision: subagent,
    stagedTools,
    toolResults,
  });

  return {
    implemented: mainResult.implemented,
    blocked: false,
    blockedReason: null,
    sanitizedMessage: sanitized.sanitizedMessage,
    subagent: {
      requiresTools: subagent.requiresTools,
      selectedToolNames: subagent.selectedTools.map((t) => t.name),
      forbiddenToolName: subagent.forbiddenToolName,
    },
    stagedTools,
    toolCalls: mainResult.toolCalls || [],
    toolResults,
    ...(mainResult.toolCalls?.[0] ? { toolCall: mainResult.toolCalls[0] } : {}),
    reply: mainResult.reply,
  };
};

module.exports = {
  BRAIN_OFFLINE_MESSAGE,
  PROFANITY_REJECTION_MESSAGE,
  ROLE_FORBIDDEN_MESSAGE,
  createChatBackupCopy,
  restoreSessionFromChatBackup,
  sanitizeAndValidateInput,
  matchThemeIntent,
  runToolRouterSubagent,
  captureToolSnapshots,
  executeReadOnlyTools,
  runMainAssistantAgent,
  runAssistantPipeline,
};
