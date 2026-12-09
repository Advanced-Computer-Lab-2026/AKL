import { apiRequest } from "@/lib/api";

import type { AssistantReply, ChatEntry, ReplyMood } from "./types";

export const ASSISTANT_UNAVAILABLE_MESSAGE =
  "I can't connect to my brain right now, please wait a moment";

export const ASSISTANT_UNAVAILABLE_REPLY: AssistantReply = {
  text: ASSISTANT_UNAVAILABLE_MESSAGE,
  mood: "bad",
};

export interface AssistantSessionMessage {
  id?: string;
  role: "user" | "assistant";
  content: string;
  mood?: ReplyMood;
  link?: { label: string; to: string };
  metadata?: Record<string, unknown>;
  createdAt?: string;
}

export interface AssistantSessionResponse {
  sessionId: string;
  userId: string;
  title: string;
  maxMessagesPerRole: number;
  maxContextWindow: number;
  messages: AssistantSessionMessage[];
  entries?: ChatEntry[];
  context?: Record<string, unknown>;
  pipelineImplemented?: boolean;
  reply?: AssistantReply;
  lastMessageAt?: string;
  createdAt?: string;
  updatedAt?: string;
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
 * Calls `POST /api/assistant` with `{ sessionId, message }` to start the AI
 * pipeline. Returns `"I can't connect to my brain right now, please wait a moment"`
 * until the backend AI pipeline is connected or whenever the request fails.
 */
export async function sendAssistantMessage(
  sessionId: string,
  message: string,
  token?: string | null,
  context?: Record<string, unknown>,
): Promise<AssistantReply> {
  try {
    const response = await apiRequest<AssistantSessionResponse>("/assistant", {
      method: "POST",
      body: {
        sessionId,
        message,
        ...(context ? { context } : {}),
      },
      token,
    });

    if (response.pipelineImplemented && response.reply?.text) {
      return response.reply;
    }

    return ASSISTANT_UNAVAILABLE_REPLY;
  } catch {
    return ASSISTANT_UNAVAILABLE_REPLY;
  }
}
