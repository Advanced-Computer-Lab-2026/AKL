import * as React from "react";
import { toast } from "sonner";
import type { Socket } from "socket.io-client";

import { useApiResource } from "@/hooks/useApiResource";
import { useAuth } from "@/hooks/useAuth";

import { fetchMessages, markRead, sendMessage } from "../api";
import type { ChatMessage, MessagePage } from "../types";

const loadFirstPage = (token: string, conversationId: string) =>
  fetchMessages(token, conversationId);

// ponytail: in-memory per tab, never evicted; fine for a handful of chats.
const pageCache = new Map<string, MessagePage>();

const withoutDuplicates = (messages: ChatMessage[]) => {
  const seen = new Set<string>();
  return messages.filter((m) => !seen.has(m.id) && seen.add(m.id));
};

/**
 * One chat's messages: the latest page, older pages on request, and new messages as they arrive.
 * Mount it with `key={conversationId}` so each chat starts fresh. `onRead` runs once the chat
 * has been marked read, so the list can clear its unread count.
 */
export function useMessages(
  conversationId: string,
  socket: Socket | null,
  onRead: () => void,
) {
  const { token } = useAuth();
  const resource = useApiResource(loadFirstPage, conversationId);
  const { reload, update } = resource;
  // Show the last-seen page at once when reopening a chat; the fresh page replaces it.
  if (resource.state.status === "ready")
    pageCache.set(conversationId, resource.state.data);
  const cached = pageCache.get(conversationId);
  const state: typeof resource.state =
    resource.state.status === "loading" && cached
      ? { status: "ready", data: cached }
      : resource.state;
  const [isSending, setIsSending] = React.useState(false);
  const [isLoadingOlder, setIsLoadingOlder] = React.useState(false);
  const isReady = state.status === "ready";
  const onReadRef = React.useRef(onRead);
  React.useEffect(() => {
    onReadRef.current = onRead;
  });

  const append = React.useCallback(
    (message: ChatMessage) =>
      update((page: MessagePage) => ({
        ...page,
        messages: withoutDuplicates([...page.messages, message]),
      })),
    [update],
  );

  React.useEffect(() => {
    if (!token || !isReady) return;
    markRead(token, conversationId).then(
      () => onReadRef.current(),
      () => undefined,
    );
  }, [token, isReady, conversationId]);

  React.useEffect(() => {
    if (!socket || !token) return;
    const handleMessage = ({ message }: { message: ChatMessage }) => {
      if (message.conversationId !== conversationId) return;
      append(message);
      markRead(token, conversationId).then(
        () => onReadRef.current(),
        () => undefined,
      );
    };
    socket.on("message:new", handleMessage);
    return () => {
      socket.off("message:new", handleMessage);
    };
  }, [socket, token, conversationId, append]);

  const send = async (body: string) => {
    if (!token) return false;
    setIsSending(true);
    try {
      append(await sendMessage(token, conversationId, body));
      return true;
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Couldn't send the message.",
      );
      return false;
    } finally {
      setIsSending(false);
    }
  };

  const loadOlder = async () => {
    if (!token || state.status !== "ready" || !state.data.messages.length)
      return;
    setIsLoadingOlder(true);
    try {
      const older = await fetchMessages(
        token,
        conversationId,
        state.data.messages[0].createdAt,
      );
      update((page) => ({
        hasMore: older.hasMore,
        messages: withoutDuplicates([...older.messages, ...page.messages]),
      }));
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Couldn't load older messages.",
      );
    } finally {
      setIsLoadingOlder(false);
    }
  };

  return { state, reload, send, isSending, loadOlder, isLoadingOlder };
}
