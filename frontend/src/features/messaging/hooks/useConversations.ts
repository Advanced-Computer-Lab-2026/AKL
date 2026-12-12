import * as React from "react";
import type { Socket } from "socket.io-client";

import { useApiResource } from "@/hooks/useApiResource";

import { fetchConversations } from "../api";
import type { ChatMessage, Conversation } from "../types";

/**
 * The chat list, kept live: a new message moves its chat to the top with a fresh preview, and
 * counts as unread unless that chat is the one open. A message for a chat not in the list yet
 * reloads the list.
 */
export function useConversations(
  socket: Socket | null,
  activeId: string | undefined,
) {
  const resource = useApiResource(fetchConversations);
  const { state, update, refresh } = resource;
  const rows = state.status === "ready" ? state.data : null;

  React.useEffect(() => {
    if (!socket) return;
    const handleMessage = ({ message }: { message: ChatMessage }) => {
      if (!rows?.some((row) => row.id === message.conversationId)) {
        refresh();
        return;
      }
      const bump = (row: Conversation): Conversation => ({
        ...row,
        lastMessageAt: message.createdAt,
        lastMessagePreview: message.body,
        unread: row.id === activeId ? 0 : row.unread + 1,
      });
      update((current) => [
        ...current.filter((row) => row.id === message.conversationId).map(bump),
        ...current.filter((row) => row.id !== message.conversationId),
      ]);
    };
    socket.on("message:new", handleMessage);
    return () => {
      socket.off("message:new", handleMessage);
    };
  }, [socket, activeId, rows, update, refresh]);

  return resource;
}
