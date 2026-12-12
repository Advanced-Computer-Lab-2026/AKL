import { apiRequest } from "@/lib/api";

import type { ChatMessage, Conversation, MessagePage } from "./types";

export type { ChatMessage, Conversation, MessagePage };

export const fetchConversations = (token: string) =>
  apiRequest<Conversation[]>("/messages/conversations", { token });

/** Students leave `studentId` out: they always chat with their own advisor. */
export const openAdvisingChat = (token: string, studentId?: string) =>
  apiRequest<Conversation>("/messages/conversations/advising", {
    method: "POST",
    body: studentId ? { studentId } : {},
    token,
  });

export const openSessionChat = (token: string, sessionId: string) =>
  apiRequest<Conversation>("/messages/conversations/session", {
    method: "POST",
    body: { sessionId },
    token,
  });

/** One page of messages, oldest first; `before` is the oldest message already loaded. */
export const fetchMessages = (
  token: string,
  conversationId: string,
  before?: string,
) =>
  apiRequest<MessagePage>(
    `/messages/conversations/${conversationId}/messages${before ? `?before=${encodeURIComponent(before)}` : ""}`,
    { token },
  );

export const sendMessage = (
  token: string,
  conversationId: string,
  body: string,
) =>
  apiRequest<ChatMessage>(
    `/messages/conversations/${conversationId}/messages`,
    {
      method: "POST",
      body: { body },
      token,
    },
  );

export const markRead = (token: string, conversationId: string) =>
  apiRequest<{ read: boolean }>(
    `/messages/conversations/${conversationId}/read`,
    {
      method: "POST",
      token,
    },
  );

export const leaveChat = (token: string, conversationId: string) =>
  apiRequest<{ left: boolean }>(
    `/messages/conversations/${conversationId}/leave`,
    {
      method: "POST",
      token,
    },
  );

export const deleteChat = (token: string, conversationId: string) =>
  apiRequest<{ deleted: boolean }>(
    `/messages/conversations/${conversationId}`,
    {
      method: "DELETE",
      token,
    },
  );
