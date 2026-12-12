import { ArrowLeft, Video } from "lucide-react";
import * as React from "react";
import type { Socket } from "socket.io-client";

import { ListEmptyState } from "@/components/ListEmptyState";
import { ResourceContent } from "@/components/ResourceContent";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";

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
  /** Back to the chat list; phones only, where the list is hidden while a chat is open. */
  onBack?: () => void;
}

/** One open chat: its messages, the box to write in, and the video call. Mount with `key={id}`. */
export function ChatPane({ conversation, socket, onRead, onChanged, onDeleted, onBack }: ChatPaneProps) {
  const { user } = useAuth();
  const messages = useMessages(conversation.id, socket, onRead);
  const call = useVideoCall(socket, conversation.id);
  const listRef = React.useRef<HTMLUListElement>(null);

  const last = messages.state.status === "ready" ? messages.state.data.messages.at(-1)?.id : undefined;
  React.useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [last]);

  return (
    // On phones the chat fills the screen under the sticky header, so the box to write in stays in view.
    <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-border bg-card max-lg:h-[calc(100svh-6rem)] max-lg:flex-none">
      <header className="flex items-center justify-between gap-2 border-b border-border px-2 py-2.5 sm:gap-3 sm:px-4 sm:py-3">
        {onBack && (
          <Button
            variant="ghost"
            size="icon-lg"
            aria-label="Back to chats"
            className="shrink-0 lg:hidden"
            onClick={onBack}
          >
            <ArrowLeft aria-hidden="true" />
          </Button>
        )}
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-heading text-lg font-semibold">{conversation.title}</h2>
          <p className="truncate text-sm text-muted-foreground">{conversation.subtitle}</p>
        </div>
        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          {call.status === "idle" && (
            <Button
              variant={call.isCallRunning ? "default" : "outline"}
              size="lg"
              aria-label={call.isCallRunning ? "Join call" : "Video call"}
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
          <ChatMenu conversation={conversation} onLeft={onChanged} onDeleted={onDeleted} />
        </div>
      </header>

      {call.status !== "idle" && <VideoCallPanel call={call} />}

      {/* Fills the space between header and composer, so the composer stays at the bottom while loading. */}
      <div className="flex min-h-0 flex-1 flex-col">
      <ResourceContent state={messages.state} onRetry={messages.reload} loadingLabel="Loading messages">
        {(page) => (
          <ul ref={listRef} className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3 sm:p-4">
            {page.hasMore && (
              <li className="flex justify-center">
                <Button variant="outline" size="sm" disabled={messages.isLoadingOlder} onClick={messages.loadOlder}>
                  {messages.isLoadingOlder ? "Loading…" : "Show earlier messages"}
                </Button>
              </li>
            )}
            {page.messages.length === 0 && (
              <li>
                <ListEmptyState size="compact" message="No messages yet. Say hello." />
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
