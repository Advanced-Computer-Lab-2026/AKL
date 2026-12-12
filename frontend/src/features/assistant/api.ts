import { ApiError, apiRequest } from "@/lib/api";

import { dispatchAssistantDataChanged } from "./events";
import type { AssistantToolCallDescriptor } from "./tools";
import type {
  AssistantReply,
  AssistantRevertInfo,
  ChatEntry,
  ReplyMood,
} from "./types";

export const ASSISTANT_UNAVAILABLE_MESSAGE =
  "I can't connect to my brain right now, please wait a moment";

export const ASSISTANT_UNAVAILABLE_REPLY: AssistantReply = {
  text: ASSISTANT_UNAVAILABLE_MESSAGE,
  mood: "bad",
};

export const ASSISTANT_PROCESSING_ERROR_MESSAGE =
  "sorry, can't process the reply";

export const ASSISTANT_PROCESSING_ERROR_REPLY: AssistantReply = {
  text: ASSISTANT_PROCESSING_ERROR_MESSAGE,
  mood: "bad",
};

export const ASSISTANT_TIMEOUT_MS = 45_000;

export const ASSISTANT_TIMEOUT_MESSAGE =
  "I can't seem to be able to do it, sorry";

export const ASSISTANT_TIMEOUT_REPLY: AssistantReply = {
  text: ASSISTANT_TIMEOUT_MESSAGE,
  mood: "bad",
};

export interface AssistantSessionMessage {
  id?: string;
  role: "user" | "assistant";
  content: string;
  mood?: ReplyMood;
  link?: { label: string; to: string };
  links?: { label: string; to: string }[];
  metadata?: {
    revert?: AssistantRevertInfo;
    [key: string]: unknown;
  };
  createdAt?: string;
}

export interface AssistantSessionResponse {
  sessionId: string;
  userId: string;
  title: string;
  maxMessagesPerRole: number;
  maxContextWindow: number;
  hasChatBackup?: boolean;
  messages: AssistantSessionMessage[];
  entries?: ChatEntry[];
  context?: Record<string, unknown>;
  pipelineImplemented?: boolean;
  timedOut?: boolean;
  brainUnavailable?: boolean;
  processingError?: boolean;
  dataMutated?: boolean;
  blocked?: boolean;
  blockedReason?: string;
  subagent?: {
    requiresTools: boolean;
    selectedToolNames: string[];
    forbiddenToolName: string | null;
  };
  toolCalls?: AssistantToolCallDescriptor[];
  toolCall?: AssistantToolCallDescriptor;
  revertToolCall?: AssistantToolCallDescriptor;
  pendingToolCall?: AssistantToolCallDescriptor | null;
  toolResult?: unknown;
  reply?: AssistantReply;
  lastMessageAt?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface AssistantTurnResult {
  reply: AssistantReply;
  aborted?: boolean;
  toolCall?: AssistantToolCallDescriptor;
  toolCalls?: AssistantToolCallDescriptor[];
  blocked?: boolean;
}

const SESSION_STORAGE_PREFIX = "jadwal:assistant:session:";

function generateFallbackId(): string {
  return `sess_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Returns a stable `sessionId` for the signed-in user so reloading the page can
 * call `/api/assistant` with `{ sessionId }` and reconstruct the stored chat.
 */
export function getOrCreateAssistantSessionId(userId?: string): string {
  const storageKey = `${SESSION_STORAGE_PREFIX}${userId || "guest"}`;
  try {
    const existing = window.localStorage.getItem(storageKey)?.trim();
    if (existing) return existing;
    const created =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : generateFallbackId();
    window.localStorage.setItem(storageKey, created);
    return created;
  } catch {
    return generateFallbackId();
  }
}

/**
 * Generates and stores a brand-new `sessionId` for the signed-in user ("New chat").
 */
export function resetAssistantSessionId(userId?: string): string {
  const storageKey = `${SESSION_STORAGE_PREFIX}${userId || "guest"}`;
  const created =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : generateFallbackId();
  try {
    window.localStorage.setItem(storageKey, created);
  } catch {
    // Ignore blocked storage
  }
  return created;
}

/**
 * Pairs raw `{ role: "user" | "assistant", content }` session messages from
 * MongoDB into `ChatEntry` items for `SpeechBubble`.
 */
export function buildEntriesFromMessages(
  messages: readonly AssistantSessionMessage[],
): ChatEntry[] {
  const entries: ChatEntry[] = [];
  let pendingQuestion: string | null = null;

  for (const msg of messages) {
    if (msg.role === "user") {
      if (pendingQuestion !== null) {
        entries.push({
          id: entries.length + 1,
          question: pendingQuestion,
          reply: ASSISTANT_UNAVAILABLE_REPLY,
        });
      }
      pendingQuestion = msg.content;
    } else if (msg.role === "assistant") {
      entries.push({
        id: entries.length + 1,
        question: pendingQuestion,
        reply: {
          text: msg.content || ASSISTANT_UNAVAILABLE_MESSAGE,
          mood: msg.mood ?? "plain",
          ...(msg.link?.to ? { link: msg.link } : {}),
          ...(msg.metadata?.revert ? { revert: msg.metadata.revert } : {}),
        },
      });
      pendingQuestion = null;
    }
  }

  if (pendingQuestion !== null) {
    entries.push({
      id: entries.length + 1,
      question: pendingQuestion,
      reply: ASSISTANT_UNAVAILABLE_REPLY,
    });
  }

  return entries;
}

/**
 * Calls `POST /api/assistant` with `{ sessionId }` only to fetch the stored
 * MongoDB session and reconstruct its chat entries.
 */
export async function fetchAssistantSession(
  sessionId: string,
  token?: string | null,
): Promise<{ session: AssistantSessionResponse; entries: ChatEntry[] }> {
  const session = await apiRequest<AssistantSessionResponse>("/assistant", {
    method: "POST",
    body: { sessionId },
    token,
  });
  const entries =
    Array.isArray(session.entries) && session.entries.length > 0
      ? session.entries
      : buildEntriesFromMessages(session.messages ?? []);
  return { session, entries };
}

/**
 * Calls `POST /api/assistant` with `{ sessionId, message }` through the 8-stage
 * AI pipeline and returns both `reply` and any emitted `toolCall` / `toolCalls`.
 */
export async function sendAssistantTurn(
  sessionId: string,
  message: string,
  token?: string | null,
  context?: Record<string, unknown>,
  timeoutMs = ASSISTANT_TIMEOUT_MS,
  externalSignal?: AbortSignal,
): Promise<AssistantTurnResult> {
  const controller = new AbortController();
  let didTimeout = false;
  let didUserAbort = Boolean(externalSignal?.aborted);
  let timerId: ReturnType<typeof setTimeout> | undefined;

  const onExternalAbort = () => {
    didUserAbort = true;
    controller.abort();
  };
  if (externalSignal) {
    if (externalSignal.aborted) {
      return {
        reply: { text: "Stopped generating.", mood: "plain" },
        aborted: true,
      };
    }
    externalSignal.addEventListener("abort", onExternalAbort, { once: true });
  }

  const timeoutPromise = new Promise<never>((_, reject) => {
    timerId = setTimeout(() => {
      didTimeout = true;
      controller.abort();
      reject(new Error("ASSISTANT_TIMEOUT"));
    }, timeoutMs);
  });

  try {
    const response = await Promise.race([
      apiRequest<AssistantSessionResponse>("/assistant", {
        method: "POST",
        body: {
          sessionId,
          message,
          ...(context ? { context } : {}),
        },
        token,
        signal: controller.signal,
      }),
      timeoutPromise,
    ]);

    if (response.timedOut) {
      return { reply: response.reply ?? ASSISTANT_TIMEOUT_REPLY };
    }

    if (response.brainUnavailable || response.pipelineImplemented === false) {
      return { reply: ASSISTANT_UNAVAILABLE_REPLY };
    }

    if (response.reply?.text) {
      const primaryToolCall = response.toolCall ?? response.toolCalls?.[0];
      if (response.dataMutated) {
        dispatchAssistantDataChanged({
          toolName: primaryToolCall?.toolName,
          action: "executed",
        });
      }
      return {
        reply: response.reply,
        blocked: response.blocked,
        ...(primaryToolCall ? { toolCall: primaryToolCall } : {}),
        ...(response.toolCalls ? { toolCalls: response.toolCalls } : {}),
      };
    }

    return { reply: ASSISTANT_PROCESSING_ERROR_REPLY };
  } catch (err) {
    if (didUserAbort) {
      return {
        reply: { text: "Stopped generating.", mood: "plain" },
        aborted: true,
      };
    }
    if (didTimeout || (err instanceof Error && err.name === "AbortError")) {
      return { reply: ASSISTANT_TIMEOUT_REPLY };
    }
    // TEMPORARY DEBUG LOGGING
    console.error("[Assistant API error]", err);
    if (err instanceof ApiError && err.status > 0 && err.status < 500) {
      return { reply: ASSISTANT_PROCESSING_ERROR_REPLY };
    }
    return { reply: ASSISTANT_UNAVAILABLE_REPLY };
  } finally {
    if (timerId !== undefined) {
      clearTimeout(timerId);
    }
    if (externalSignal) {
      externalSignal.removeEventListener("abort", onExternalAbort);
    }
  }
}

/**
 * Calls `POST /api/assistant` with `{ sessionId, message }` and returns the
 * `AssistantReply` (`"I can't connect to my brain right now, please wait a moment"`
 * when the pipeline is unimplemented or unreachable).
 */
export async function sendAssistantMessage(
  sessionId: string,
  message: string,
  token?: string | null,
  context?: Record<string, unknown>,
): Promise<AssistantReply> {
  const { reply } = await sendAssistantTurn(sessionId, message, token, context);
  return reply;
}

/**
 * Stage 7: Confirms or cancels a pending `danger: true` backend tool call after
 * the user clicks Confirm or Cancel in the confirmation popup.
 */
export async function confirmAssistantToolCall(
  sessionId: string,
  callId: string,
  confirmed: boolean,
  token?: string | null,
): Promise<AssistantReply> {
  const response = await apiRequest<AssistantSessionResponse>(
    "/assistant/tool-confirmation",
    {
      method: "POST",
      body: { sessionId, callId, confirmed },
      token,
    },
  );
  if (confirmed && response.dataMutated) {
    dispatchAssistantDataChanged({ action: "confirmed" });
  }
  return (
    response.reply ?? {
      text: confirmed
        ? "Action confirmed and completed."
        : "Okay, I cancelled that action.",
      mood: confirmed ? "ok" : "plain",
    }
  );
}

/**
 * Stage 5: Reverts a tool's pre-change snapshot via `POST /api/assistant/revert`
 * when the user presses the "Revert changes" button.
 */
export async function revertAssistantSnapshot(
  sessionId: string,
  snapshotId: string,
  token?: string | null,
): Promise<{
  reply: AssistantReply;
  revertToolCall?: AssistantToolCallDescriptor;
}> {
  const response = await apiRequest<AssistantSessionResponse>(
    "/assistant/revert",
    {
      method: "POST",
      body: { sessionId, snapshotId },
      token,
    },
  );
  if (response.dataMutated) {
    dispatchAssistantDataChanged({
      toolName: response.revertToolCall?.toolName,
      action: "reverted",
    });
  }
  return {
    reply: response.reply ?? {
      text: "Reverted the changes back to their previous state.",
      mood: "ok",
    },
    ...(response.revertToolCall
      ? { revertToolCall: response.revertToolCall }
      : {}),
  };
}

/**
 * Stage 2: Restores a session from its server-side `chatBackup` snapshot.
 */
export async function restoreAssistantChatBackup(
  sessionId: string,
  token?: string | null,
): Promise<AssistantSessionResponse> {
  return apiRequest<AssistantSessionResponse>("/assistant/restore-backup", {
    method: "POST",
    body: { sessionId },
    token,
  });
}
