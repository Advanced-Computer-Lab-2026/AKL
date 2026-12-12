import { ArrowLeft, Video } from "lucide-react";
import * as React from "react";
import type { Socket } from "socket.io-client";

import { ListEmptyState } from "@/components/ListEmptyState";
import { ResourceContent } from "@/components/ResourceContent";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { cn } from "@/lib/utils";

import { useMessages } from "../hooks/useMessages";
import { useVideoCall } from "../hooks/useVideoCall";
import type { Conversation } from "../types";
import { ChatMenu } from "./ChatMenu";
import { MessageBubble } from "./MessageBubble";
import { MessageComposer } from "./MessageComposer";
import { VideoCallPanel } from "./VideoCallPanel";

interface ChatPaneProps {
  conversation: Conversation;
  socket: Socket | null;
  /** The chat was marked read, so the list can clear its unread count. */
  onRead: () => void;
  /** The chat's state changed (the student left it). */
  onChanged: () => void;
  onDeleted: () => void;
  /** Back to the chat list (small screens only). */
  onBack: () => void;
}

/** One open chat: its messages, the box to write in, and the video call. Mount with `key={id}`. */
export function ChatPane({
  conversation,
  socket,
  onRead,
  onChanged,
  onDeleted,
  onBack,
}: ChatPaneProps) {
  const { user } = useAuth();
  const messages = useMessages(conversation.id, socket, onRead);
  const call = useVideoCall(socket, conversation.id);
  const listRef = React.useRef<HTMLUListElement>(null);

  const page = messages.state.status === "ready" ? messages.state.data : null;
  const first = page?.messages[0]?.id;
  const last = page?.messages.at(-1);
  const isNearBottom = React.useRef(true);
  const heightBeforeOlder = React.useRef<number | null>(null);

  // A new message scrolls to the bottom, unless you scrolled up to read (your own always does).
  React.useLayoutEffect(() => {
    const list = listRef.current;
    if (list && (isNearBottom.current || last?.senderId === user?.id))
      list.scrollTop = list.scrollHeight;
  }, [last?.id, last?.senderId, user?.id]);

  // Earlier messages load above what you were reading, so keep that in view.
  React.useLayoutEffect(() => {
    const list = listRef.current;
    if (list && heightBeforeOlder.current !== null) {
      list.scrollTop += list.scrollHeight - heightBeforeOlder.current;
    }
    heightBeforeOlder.current = null;
  }, [first]);

  const showEarlier = async () => {
    heightBeforeOlder.current = listRef.current?.scrollHeight ?? null;
    await messages.loadOlder();
  };

  return (
    <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-border bg-card">
      <header className="flex items-center justify-between gap-2 border-b border-border px-2 py-2.5 sm:gap-3 sm:px-4 sm:py-3">
        <div className="flex min-w-0 flex-1 items-center gap-1 sm:gap-2">
          <Button
            variant="ghost"
            size="icon-lg"
            className="shrink-0 lg:hidden"
            aria-label="Back to chats"
            onClick={onBack}
          >
            <ArrowLeft aria-hidden="true" />
          </Button>
          <div className="min-w-0">
            <h2 className="truncate font-heading text-lg font-semibold">
              {conversation.title}
            </h2>
            <p className="truncate text-sm text-muted-foreground">
              {conversation.subtitle}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          {call.status === "idle" && (
            <Button
              variant={call.isCallRunning ? "default" : "outline"}
              size="lg"
              onClick={call.join}
            >
              <Video aria-hidden="true" data-icon="inline-start" />
              {/* Phones show the camera alone, unless a call is waiting to be joined. */}
              <span className={call.isCallRunning ? undefined : "max-sm:sr-only"}>
                {call.isCallRunning ? "Join call" : "Video call"}
              </span>
            </Button>
          )}
          {call.status === "joining" && (
            <Button variant="outline" size="lg" disabled>
              Joining…
            </Button>
          )}
          <ChatMenu
            conversation={conversation}
            onLeft={onChanged}
            onDeleted={onDeleted}
          />
        </div>
      </header>

      {call.status !== "idle" && <VideoCallPanel call={call} />}

      <div
        className={cn(
          "flex min-h-0 flex-1 flex-col justify-center",
          messages.state.status === "error" && "items-start p-4",
        )}
      >
        <ResourceContent
          state={messages.state}
          onRetry={messages.reload}
          loadingLabel="Loading messages"
        >
          {(page) => (
            <ul
              ref={listRef}
              onScroll={(event) => {
                const list = event.currentTarget;
                isNearBottom.current =
                  list.scrollHeight - list.scrollTop - list.clientHeight < 120;
              }}
              className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3 sm:p-4 [&>li:first-child]:mt-auto"
            >
              {page.hasMore && (
                <li className="flex justify-center">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={messages.isLoadingOlder}
                    onClick={showEarlier}
                  >
                    {messages.isLoadingOlder
                      ? "Loading…"
                      : "Show earlier messages"}
                  </Button>
                </li>
              )}
              {page.messages.length === 0 && (
                <li className="my-auto">
                  <ListEmptyState
                    size="compact"
                    message={
                      conversation.canPost
                        ? "No messages yet. Say hello."
                        : "No messages in this chat."
                    }
                  />
                </li>
              )}
              {page.messages.map((message) => (
                <MessageBubble
                  key={message.id}
                  message={message}
                  isMine={message.senderId === user?.id}
                  showSender={conversation.type === "PEER_SESSION"}
                />
              ))}
            </ul>
          )}
        </ResourceContent>
      </div>

      <MessageComposer
        canPost={conversation.canPost}
        closedMessage={conversation.closedMessage}
        isSending={messages.isSending}
        onSend={messages.send}
      />
    </section>
  );
}
