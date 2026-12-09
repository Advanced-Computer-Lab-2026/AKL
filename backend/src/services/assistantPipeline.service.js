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
  getToolCatalogForUser,
  getToolsForRole,
  PALETTE_LABELS,
} = require("./assistantTools.service");
const {
  ROLE_CAPABILITIES_CATALOG,
  formatRoleList,
  getNavigationPagesForUser,
  matchNavigationIntent,
} = require("./assistantNavigation.service");
const {
  WEBSITE_CONTEXT,
  WEBSITE_CONTEXT_PROMPT_BLOCK,
} = require("./assistantWebsiteContext");

const BRAIN_OFFLINE_MESSAGE =
  "I can't connect to my brain right now, please wait a moment";

const PROCESSING_ERROR_MESSAGE = "sorry, can't process the reply";

const TIMEOUT_MESSAGE = "I can't seem to be able to do it, sorry";

const PIPELINE_TIMEOUT_MS = 30_000;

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

const isBrainUnavailableReason = (reason) =>
  reason === "MISSING_API_KEY" ||
  reason === "INVALID_API_KEY" ||
  reason === "API_UNREACHABLE";

/**
 * Gemini JSON helper distinguishing brain/connectivity/API-key failures from
 * per-message processing/formatting failures.
 *
 * @returns {Promise<{ ok: true, data: any } | { ok: false, reason: "MISSING_API_KEY" | "INVALID_API_KEY" | "API_UNREACHABLE" | "PROCESSING_ERROR", status?: number }>}
 */
const callGeminiJson = async (
  systemInstruction,
  userPrompt,
  { signal, deadlineAt } = {},
) => {
  if (!env.geminiApiKey || typeof fetch !== "function") {
    console.warn("[Assistant Gemini] Missing GEMINI_API_KEY or fetch");
    return { ok: false, reason: "MISSING_API_KEY" };
  }

  if (signal?.aborted) {
    return { ok: false, reason: "TIMEOUT" };
  }

  const remainingMs =
    typeof deadlineAt === "number"
      ? Math.max(0, deadlineAt - Date.now())
      : PIPELINE_TIMEOUT_MS;
  if (remainingMs <= 0) {
    return { ok: false, reason: "TIMEOUT" };
  }

  const controller = new AbortController();
  const onParentAbort = () => controller.abort();
  if (signal) {
    signal.addEventListener("abort", onParentAbort, { once: true });
  }
  const timerId = setTimeout(() => controller.abort(), remainingMs);

  let response;
  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(env.geminiModel)}:generateContent?key=${encodeURIComponent(env.geminiApiKey)}`;
    response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemInstruction }] },
        contents: [{ role: "user", parts: [{ text: userPrompt }] }],
        generationConfig: {
          responseMimeType: "application/json",
          temperature: 0.1,
        },
      }),
    });
  } catch (err) {
    if (err?.name === "AbortError" || controller.signal.aborted) {
      return { ok: false, reason: "TIMEOUT" };
    }
    console.error("[Assistant Gemini] Network/fetch error:", err);
    return { ok: false, reason: "API_UNREACHABLE" };
  } finally {
    clearTimeout(timerId);
    if (signal) {
      signal.removeEventListener("abort", onParentAbort);
    }
  }

  if (!response.ok) {
    const rawErr = await response.text().catch(() => "");
    console.error(
      `[Assistant Gemini] HTTP ${response.status} error:`,
      rawErr,
    );
    if (
      response.status === 401 ||
      response.status === 403 ||
      (response.status === 400 &&
        /API_KEY_INVALID|API key not valid|PERMISSION_DENIED|UNAUTHENTICATED|API_KEY/i.test(
          rawErr,
        ))
    ) {
      return { ok: false, reason: "INVALID_API_KEY", status: response.status };
    }
    if (response.status >= 500) {
      return { ok: false, reason: "API_UNREACHABLE", status: response.status };
    }
    return { ok: false, reason: "PROCESSING_ERROR", status: response.status };
  }

  try {
    const payload = await response.json();
    const rawText = payload?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      return { ok: false, reason: "PROCESSING_ERROR" };
    }
    const parsed = JSON.parse(rawText);
    return { ok: true, data: parsed };
  } catch {
    return { ok: false, reason: "PROCESSING_ERROR" };
  }
};

const splitCompoundClauses = (message) =>
  String(message || "")
    .split(/\s*(?:,|;|\band\s+then\b|\bthen\b|\band\b)\s*/i)
    .map((part) => part.trim())
    .filter(Boolean);

const matchSingleDeterministicClause = ({
  clause,
  user,
  allowedTools,
  allowedNames,
  navigationPages,
  contextWindow = [],
  sessionContext = {},
}) => {
  // A. Built-in `change_theme`
  const changeThemeDef = getAssistantTool("change_theme");
  if (changeThemeDef) {
    let themeIntent = matchThemeIntent(clause, sessionContext);

    if (!themeIntent && contextWindow.length >= 2) {
      const prevAssistant = [...contextWindow]
        .slice(0, -1)
        .reverse()
        .find((m) => m.role === "assistant");
      if (
        prevAssistant &&
        /which theme would you like/i.test(prevAssistant.content)
      ) {
        const bare = clause.toLowerCase();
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
          forbidden: {
            requiresTools: false,
            forbiddenToolName: "change_theme",
            selectedTools: [],
            candidateCalls: [],
            clarificationPrompt: null,
          },
        };
      }
      if (themeIntent === "ASK_WHICH") {
        return {
          clarificationPrompt:
            "Which theme would you like? You can choose Espresso, Light, Sage, or Dark mode.",
          selectedTools: allowedTools.filter((t) => t.name === "change_theme"),
        };
      }
      return {
        call: { toolName: "change_theme", args: { theme: themeIntent } },
      };
    }
  }

  // B. Detect explicit role-restricted capability requests
  for (const cap of ROLE_CAPABILITIES_CATALOG) {
    if (cap.roles.includes(user.role)) continue;
    if (cap.intentPatterns?.some((pattern) => pattern.test(clause))) {
      return {
        forbidden: {
          requiresTools: false,
          forbiddenToolName: cap.name,
          forbiddenAllowedRoles: [...cap.roles],
          forbiddenDescription: cap.description,
          selectedTools: [],
          candidateCalls: [],
          clarificationPrompt: null,
        },
      };
    }
  }

  // C. Deterministic navigation routing
  if (allowedNames.has("navigate_to_page")) {
    const navMatch = matchNavigationIntent(
      clause,
      user.role,
      user.studentProfile?.studentType,
    );
    if (navMatch) {
      return {
        call: {
          toolName: "navigate_to_page",
          args: { to: navMatch.to, label: navMatch.label },
        },
      };
    }
  }

  // D. Deterministic search-box / text-box typing routing
  if (allowedNames.has("type_in_textbox")) {
    const idPrefixMatch = clause.match(
      /\b(?:id|student\s*id)\s+(?:starts?\s+with|beginning\s+with|like|is|=)\s+["']?([a-z0-9-]+)["']?/i,
    );
    if (idPrefixMatch) {
      const currentPath =
        typeof sessionContext?.pathname === "string"
          ? sessionContext.pathname
          : "";
      const studentListPage =
        navigationPages.find((p) => p.to === currentPath && p.filterKeys) ||
        navigationPages.find((p) =>
          [
            "/admin/students",
            "/coordinator/students",
            "/advisor/students",
          ].includes(p.to),
        );
      if (studentListPage) {
        return {
          call: {
            toolName: "type_in_textbox",
            args: {
              page: studentListPage.to,
              target: "search",
              text: idPrefixMatch[1],
            },
          },
        };
      }
    }
  }

  // E. Deterministic filter routing
  if (allowedNames.has("filter_page")) {
    if (/\b(clear|reset|remove)\b.*\b(filters?|search)\b/i.test(clause)) {
      return {
        call: {
          toolName: "filter_page",
          args: {
            ...(typeof sessionContext?.pathname === "string"
              ? { page: sessionContext.pathname }
              : {}),
            clear: true,
          },
        },
      };
    }
    const semMatch = clause.match(/\bsemester\s*(\d{1,2})\b/i);
    if (semMatch) {
      const currentPath =
        typeof sessionContext?.pathname === "string"
          ? sessionContext.pathname
          : "";
      const studentListPage =
        navigationPages.find((p) => p.to === currentPath && p.filterKeys) ||
        navigationPages.find((p) =>
          ["/admin/students", "/coordinator/students"].includes(p.to),
        );
      if (
        studentListPage &&
        studentListPage.filterKeys?.includes("currentSemester")
      ) {
        return {
          call: {
            toolName: "filter_page",
            args: {
              page: studentListPage.to,
              filters: { currentSemester: semMatch[1] },
            },
          },
        };
      }
    }
  }

  // F. Deterministic logout
  if (
    allowedNames.has("logout") &&
    /\b(log\s*out|sign\s*out)\b/i.test(clause) &&
    !/^\s*(how\s+(do|can|to)|where)\b/i.test(clause)
  ) {
    return { call: { toolName: "logout", args: {} } };
  }

  // G. Deterministic PDF/CSV export
  if (
    allowedNames.has("export_data") &&
    /\b(export|download)\b.*\b(pdf|csv|transcript|schedule|report)\b/i.test(
      clause,
    ) &&
    !/^\s*(how\s+(do|can|to)|where)\b/i.test(clause)
  ) {
    const format = /\bpdf\b/i.test(clause)
      ? "pdf"
      : /\bcsv\b/i.test(clause)
        ? "csv"
        : "any";
    return {
      call: {
        toolName: "export_data",
        args: {
          format,
          ...(typeof sessionContext?.pathname === "string"
            ? { page: sessionContext.pathname }
            : {}),
        },
      },
    };
  }

  // H. Deterministic popups management
  if (
    allowedNames.has("manage_popups") &&
    /\b(disable|turn\s*off|mute|hide|enable|turn\s*on|dismiss|close)\b.*\b(popups?|pop-ups?|modals?|dialogs?|toasts?|notifications?\s*popups?)\b/i.test(
      clause,
    )
  ) {
    const action = /\b(enable|turn\s*on|show)\b/i.test(clause)
      ? "enable"
      : /\b(dismiss|close)\b/i.test(clause)
        ? "dismiss"
        : "disable";
    return { call: { toolName: "manage_popups", args: { action } } };
  }

  return null;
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
  signal,
  deadlineAt,
}) => {
  const allTools = getAllRegisteredTools();
  const allowedTools = getToolsForRole(user.role);
  const allowedNames = new Set(allowedTools.map((t) => t.name));
  const toolCatalog = getToolCatalogForUser(user.role);
  const navigationPages = getNavigationPagesForUser(
    user.role,
    user.studentProfile?.studentType,
  );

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
            forbiddenAllowedRoles: [...tool.roles],
            forbiddenDescription: tool.description,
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

  // 2. Deterministic sequential multi-clause routing (e.g. "Switch to dark mode and go to students and disable popups")
  if (candidateCalls.length === 0) {
    const clauses = splitCompoundClauses(sanitizedMessage);
    const inputs = clauses.length > 1 ? clauses : [sanitizedMessage];
    let rollingContext = { ...sessionContext };

    for (const clause of inputs) {
      const outcome = matchSingleDeterministicClause({
        clause,
        user,
        allowedTools,
        allowedNames,
        navigationPages,
        contextWindow,
        sessionContext: rollingContext,
      });
      if (!outcome) continue;
      if (outcome.forbidden) return outcome.forbidden;
      if (outcome.clarificationPrompt && inputs.length === 1) {
        return {
          requiresTools: false,
          forbiddenToolName: null,
          selectedTools: outcome.selectedTools,
          candidateCalls: [],
          clarificationPrompt: outcome.clarificationPrompt,
        };
      }
      if (outcome.call) {
        candidateCalls.push(outcome.call);
        if (outcome.call.toolName === "navigate_to_page" && outcome.call.args?.to) {
          rollingContext = { ...rollingContext, pathname: outcome.call.args.to };
        } else if (outcome.call.toolName === "change_theme" && outcome.call.args?.theme) {
          rollingContext = { ...rollingContext, palette: outcome.call.args.theme };
        }
      }
    }

    // Fall back to full-message deterministic match if compound split matched nothing
    if (candidateCalls.length === 0 && clauses.length > 1) {
      const fullOutcome = matchSingleDeterministicClause({
        clause: sanitizedMessage,
        user,
        allowedTools,
        allowedNames,
        navigationPages,
        contextWindow,
        sessionContext,
      });
      if (fullOutcome?.forbidden) return fullOutcome.forbidden;
      if (fullOutcome?.clarificationPrompt) {
        return {
          requiresTools: false,
          forbiddenToolName: null,
          selectedTools: fullOutcome.selectedTools,
          candidateCalls: [],
          clarificationPrompt: fullOutcome.clarificationPrompt,
        };
      }
      if (fullOutcome?.call) {
        candidateCalls.push(fullOutcome.call);
      }
    }
  }

  // 4. Optional LLM subagent routing when GEMINI_API_KEY is configured and no deterministic match fired
  let subagentLlmErrorReason = null;
  if (candidateCalls.length === 0 && env.geminiApiKey && allowedTools.length > 0) {
    const llmResult = await callGeminiJson(
      `${WEBSITE_CONTEXT_PROMPT_BLOCK}\n\nYou are a tool-routing subagent for Jadwal. Decide if any permitted website tools are required for the user's message. If the user requests MULTIPLE actions in one message, return ALL of them in exact sequential execution order in \`calls: [...]\`. Use \`navigate_to_page\` with an exact \`to\` from \`navigationPages\` ONLY when the user wants to open a page without filtering/searching. Use \`type_in_textbox\` (\`page\`, \`target\`, \`text\`) when the user wants to type into a text box or search box (e.g. 'give me students whose id starts with 61-' -> \`type_in_textbox\` with \`page: '/admin/students'\`, \`target: 'search'\`, \`text: '61-'\`). Use \`filter_page\` with \`page\` (exact \`to\` from \`navigationPages\`, e.g. \`/admin/students\`, or omit to filter \`activeContext.pathname\`), \`search\`, \`filters\` (using only keys listed in that page's \`filterKeys\`, e.g. \`{"currentSemester": "10"}\`), or \`clear: true\` whenever the user wants to filter, clear filters, or view a filtered subset. Use \`export_data\` (\`format\`: 'pdf' | 'csv' | 'any', \`page\`?) to export PDF/CSV files, \`logout\` to sign out, and \`manage_popups\` (\`action\`: 'disable' | 'enable' | 'dismiss') to disable/enable/dismiss popups. If the user asks to perform an action from \`toolCatalog\` that has \`permittedForCurrentUser: false\`, do NOT select any tool and return \`"forbiddenToolName"\` set to that action's \`name\`. Populate \`args\` strictly matching each tool's \`parameters\` JSON schema, using \`activeContext\` when relevant. Respond strictly with JSON: {"requiresTools": boolean, "calls": [{"toolName": string, "args": object}], "forbiddenToolName"?: string | null}.`,
      JSON.stringify({
        role: user.role,
        activeContext: sessionContext,
        navigationPages,
        toolCatalog,
        tools: allowedTools,
        contextWindow,
        message: sanitizedMessage,
      }),
      { signal, deadlineAt },
    );
    if (!llmResult.ok) {
      subagentLlmErrorReason = llmResult.reason;
    } else {
      const llmDecision = llmResult.data;
      if (llmDecision?.forbiddenToolName) {
        const forbiddenEntry = toolCatalog.find(
          (entry) =>
            entry.name === llmDecision.forbiddenToolName &&
            !entry.permittedForCurrentUser,
        );
        if (forbiddenEntry) {
          return {
            requiresTools: false,
            forbiddenToolName: forbiddenEntry.name,
            forbiddenAllowedRoles: [...forbiddenEntry.roles],
            forbiddenDescription: forbiddenEntry.description,
            selectedTools: [],
            candidateCalls: [],
            clarificationPrompt: null,
          };
        }
      }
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
  }

  const selectedNames = new Set(candidateCalls.map((c) => c.toolName));
  return {
    requiresTools: candidateCalls.length > 0,
    forbiddenToolName: null,
    forbiddenAllowedRoles: null,
    forbiddenDescription: null,
    subagentLlmErrorReason,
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

const validateNavigationLink = (candidateLink, navigationPages = []) => {
  if (!candidateLink || typeof candidateLink.to !== "string") return undefined;
  const match = navigationPages.find((p) => p.to === candidateLink.to);
  if (!match) return undefined;
  return {
    label:
      typeof candidateLink.label === "string" && candidateLink.label.trim()
        ? candidateLink.label.trim()
        : match.label,
    to: match.to,
  };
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
  signal,
  deadlineAt,
}) => {
  const navigationPages = getNavigationPagesForUser(
    user.role,
    user.studentProfile?.studentType,
  );
  const toolCatalog = getToolCatalogForUser(user.role);

  if (subagentDecision?.forbiddenToolName) {
    const catalogEntry = toolCatalog.find(
      (item) => item.name === subagentDecision.forbiddenToolName,
    );
    const allowedRoles =
      subagentDecision.forbiddenAllowedRoles || catalogEntry?.roles || [];
    const roleText = formatRoleList(allowedRoles);
    const actionDescription =
      subagentDecision.forbiddenDescription || catalogEntry?.description;
    const actionClause = actionDescription
      ? ` (${actionDescription.replace(/\.$/, "")})`
      : "";
    return {
      implemented: true,
      toolCalls: [],
      reply: {
        content: `That action exists in Jadwal${actionClause}, but your account role (${user.role}) does not have permission to perform it — only ${roleText} can do that.`,
        mood: "bad",
        metadata: {
          forbiddenTool: subagentDecision.forbiddenToolName,
          allowedRoles,
        },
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
      const llmReadResult = await callGeminiJson(
        `${WEBSITE_CONTEXT_PROMPT_BLOCK}\n\nYou are No'ta, the Jadwal university assistant at GUC. Answer the user's question accurately using ONLY the provided \`toolResults\`, \`navigationPages\`, and \`activeContext\` without inventing facts. If relevant, you may include \`link: { label, to }\` using an exact \`to\` from \`navigationPages\`. Respond strictly with JSON: {"content": string, "mood": "ok" | "plain" | "bad", "link"?: {"label": string, "to": string}}.`,
        JSON.stringify({
          userRole: user.role,
          userName: user.fullName,
          activeContext: sessionContext,
          navigationPages,
          toolCatalog,
          contextWindow,
          message: sanitizedMessage,
          toolResults,
        }),
        { signal, deadlineAt },
      );
      if (llmReadResult.ok && llmReadResult.data?.content) {
        const validLink = validateNavigationLink(
          llmReadResult.data.link,
          navigationPages,
        );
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
            content: String(llmReadResult.data.content),
            mood: ["ok", "bad", "plain"].includes(llmReadResult.data.mood)
              ? llmReadResult.data.mood
              : "ok",
            ...(validLink ? { link: validLink } : {}),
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

const describeStagedToolCall = (item, navigationPages = []) => {
  if (item.toolName === "change_theme") {
    const label = PALETTE_LABELS[item.args.theme] ?? item.args.theme;
    return { text: `Switched your theme to ${label}.` };
  }
  if (item.toolName === "navigate_to_page") {
    const label = item.args.label || item.args.to;
    return {
      text: `Opening ${label}.`,
      link: { label, to: item.args.to },
    };
  }
  if (item.toolName === "filter_page") {
    const targetPage = item.args.page
      ? navigationPages.find((p) => p.to === item.args.page)
      : null;
    let text;
    if (item.args.clear) {
      text = targetPage
        ? `Cleared filters on ${targetPage.label}.`
        : "Cleared the active filters.";
    } else {
      const parts = [];
      if (item.args.search) parts.push(`search "${item.args.search}"`);
      if (item.args.filters && Object.keys(item.args.filters).length > 0) {
        parts.push(
          Object.entries(item.args.filters)
            .map(([k, v]) => `${k}=${Array.isArray(v) ? v.join(",") : String(v)}`)
            .join(", "),
        );
      }
      const summary = parts.length > 0 ? ` (${parts.join("; ")})` : "";
      text = targetPage
        ? `Applied filters on ${targetPage.label}${summary}.`
        : `Applied the requested filters${summary}.`;
    }
    return {
      text,
      ...(targetPage ? { link: { label: targetPage.label, to: targetPage.to } } : {}),
    };
  }
  if (item.toolName === "type_in_textbox") {
    const targetPage = item.args.page
      ? navigationPages.find((p) => p.to === item.args.page)
      : null;
    const boxLabel = item.args.target || "search";
    const text = targetPage
      ? `Entered "${item.args.text}" into the ${boxLabel} box on ${targetPage.label}.`
      : `Entered "${item.args.text}" into the ${boxLabel} box.`;
    return {
      text,
      ...(targetPage ? { link: { label: targetPage.label, to: targetPage.to } } : {}),
    };
  }
  if (item.toolName === "logout") {
    return { text: "Signed you out of your Jadwal session." };
  }
  if (item.toolName === "export_data") {
    const fmt =
      item.args.format && item.args.format !== "any"
        ? item.args.format.toUpperCase()
        : "file";
    return { text: `Triggered ${fmt} export.` };
  }
  if (item.toolName === "manage_popups") {
    const text =
      item.args.action === "enable"
        ? "Enabled assistant popups."
        : item.args.action === "dismiss"
          ? "Dismissed open popups."
          : "Disabled assistant popups and dismissed open popups.";
    return { text };
  }
  return { text: `Completed ${item.toolName}.` };
};

  if (stagedTools.length > 0) {
    const descriptions = stagedTools.map((item) =>
      describeStagedToolCall(item, navigationPages),
    );
    const replyContent = descriptions.map((d) => d.text).join(" ");
    const replyLink = [...descriptions].reverse().find((d) => d.link)?.link;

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
        ...(replyLink ? { link: replyLink } : {}),
      },
    };
  }

  // LLM conversational generation when GEMINI_API_KEY is present
  const llmResult = await callGeminiJson(
    `${WEBSITE_CONTEXT_PROMPT_BLOCK}\n\nYou are No'ta, the helpful university scheduling & advising assistant for Jadwal at GUC. Keep answers concise and accurate, using \`activeContext\` and \`navigationPages\` (all pages the current user's role can visit) when explaining how to do things or where to go. If the user asks about an action in \`toolCatalog\` where \`permittedForCurrentUser\` is false, explain clearly that the action exists in Jadwal but is restricted to \`allowedRoleLabels\` and cannot be done by \`userRole\`. If helpful, include \`link: { label, to }\` using an exact \`to\` from \`navigationPages\`. Respond strictly with JSON: {"content": string, "mood": "ok" | "plain" | "bad", "link"?: {"label": string, "to": string}}.`,
    JSON.stringify({
      userRole: user.role,
      userName: user.fullName,
      activeContext: sessionContext,
      navigationPages,
      toolCatalog,
      contextWindow,
      message: sanitizedMessage,
    }),
    { signal, deadlineAt },
  );

  if (llmResult.ok) {
    if (llmResult.data?.content) {
      const validLink = validateNavigationLink(
        llmResult.data.link,
        navigationPages,
      );
      return {
        implemented: true,
        toolCalls: [],
        reply: {
          content: String(llmResult.data.content),
          mood: ["ok", "bad", "plain"].includes(llmResult.data.mood)
            ? llmResult.data.mood
            : "ok",
          ...(validLink ? { link: validLink } : {}),
        },
      };
    }
    return {
      implemented: true,
      processingError: true,
      toolCalls: [],
      reply: {
        content: PROCESSING_ERROR_MESSAGE,
        mood: "bad",
        metadata: { pipelineStatus: "PROCESSING_ERROR", reason: "EMPTY_CONTENT" },
      },
    };
  }

  // Timed out waiting for AI reasoning -> stop and return timeout message
  if (llmResult.reason === "TIMEOUT") {
    return {
      implemented: true,
      timedOut: true,
      toolCalls: [],
      reply: {
        content: TIMEOUT_MESSAGE,
        mood: "bad",
        metadata: { pipelineStatus: "TIMEOUT" },
      },
    };
  }

  // Missing/invalid Gemini API key or unreachable Gemini API -> Brain offline message
  if (isBrainUnavailableReason(llmResult.reason)) {
    return {
      implemented: false,
      brainUnavailable: true,
      toolCalls: [],
      reply: {
        content: BRAIN_OFFLINE_MESSAGE,
        mood: "bad",
        metadata: {
          pipelineStatus: "NOT_IMPLEMENTED",
          reason: llmResult.reason,
        },
      },
    };
  }

  // Gemini returned a non-auth processing/formatting error
  return {
    implemented: true,
    processingError: true,
    toolCalls: [],
    reply: {
      content: PROCESSING_ERROR_MESSAGE,
      mood: "bad",
      metadata: {
        pipelineStatus: "PROCESSING_ERROR",
        reason: llmResult.reason,
      },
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
  timeoutMs = PIPELINE_TIMEOUT_MS,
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
      timedOut: false,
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

  const effectiveTimeoutMs =
    typeof timeoutMs === "number" && timeoutMs > 0
      ? timeoutMs
      : PIPELINE_TIMEOUT_MS;
  const deadlineAt = Date.now() + effectiveTimeoutMs;
  const pipelineController = new AbortController();

  const executeStages = async () => {
    // Stage 4: Subagent determines whether website tools are required
    const subagent = await runToolRouterSubagent({
      user,
      sanitizedMessage: sanitized.sanitizedMessage,
      contextWindow,
      sessionContext,
      signal: pipelineController.signal,
      deadlineAt,
    });

    if (subagent.subagentLlmErrorReason === "TIMEOUT" || pipelineController.signal.aborted) {
      return {
        implemented: true,
        timedOut: true,
        brainUnavailable: false,
        processingError: false,
        blocked: false,
        blockedReason: null,
        sanitizedMessage: sanitized.sanitizedMessage,
        subagent: null,
        stagedTools: [],
        toolCalls: [],
        toolResults: [],
        reply: {
          content: TIMEOUT_MESSAGE,
          mood: "bad",
          metadata: { pipelineStatus: "TIMEOUT" },
        },
      };
    }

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
      signal: pipelineController.signal,
      deadlineAt,
    });

    if (mainResult.timedOut) {
      return {
        implemented: true,
        timedOut: true,
        brainUnavailable: false,
        processingError: false,
        blocked: false,
        blockedReason: null,
        sanitizedMessage: sanitized.sanitizedMessage,
        subagent: null,
        stagedTools: [],
        toolCalls: [],
        toolResults: [],
        reply: mainResult.reply,
      };
    }

    return {
      implemented: mainResult.implemented,
      timedOut: false,
      brainUnavailable: Boolean(mainResult.brainUnavailable),
      processingError: Boolean(mainResult.processingError),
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

  let timerId;
  const timeoutPromise = new Promise((resolve) => {
    timerId = setTimeout(() => {
      pipelineController.abort();
      resolve({
        implemented: true,
        timedOut: true,
        brainUnavailable: false,
        processingError: false,
        blocked: false,
        blockedReason: null,
        sanitizedMessage: sanitized.sanitizedMessage,
        subagent: null,
        stagedTools: [],
        toolCalls: [],
        toolResults: [],
        reply: {
          content: TIMEOUT_MESSAGE,
          mood: "bad",
          metadata: { pipelineStatus: "TIMEOUT" },
        },
      });
    }, effectiveTimeoutMs);
  });

  try {
    return await Promise.race([executeStages(), timeoutPromise]);
  } finally {
    clearTimeout(timerId);
  }
};

module.exports = {
  BRAIN_OFFLINE_MESSAGE,
  PROCESSING_ERROR_MESSAGE,
  TIMEOUT_MESSAGE,
  PIPELINE_TIMEOUT_MS,
  PROFANITY_REJECTION_MESSAGE,
  ROLE_FORBIDDEN_MESSAGE,
  WEBSITE_CONTEXT,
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
