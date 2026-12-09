import { Video } from "lucide-react";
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
}

/** One open chat: its messages, the box to write in, and the video call. Mount with `key={id}`. */
export function ChatPane({ conversation, socket, onRead, onChanged, onDeleted }: ChatPaneProps) {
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
    <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-border bg-card">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
        <div className="min-w-0">
          <h2 className="truncate font-heading text-lg font-semibold">{conversation.title}</h2>
          <p className="text-sm text-muted-foreground">{conversation.subtitle}</p>
        </div>
        <div className="flex items-center gap-2">
          {call.status === "idle" && (
            <Button variant={call.isCallRunning ? "default" : "outline"} size="lg" onClick={call.join}>
              <Video aria-hidden="true" data-icon="inline-start" />
              {call.isCallRunning ? "Join call" : "Video call"}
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

      <ResourceContent state={messages.state} onRetry={messages.reload} loadingLabel="Loading messages">
        {(page) => (
          <ul ref={listRef} className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4">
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

      <MessageComposer
        canPost={conversation.canPost}
        closedMessage={conversation.closedMessage}
        isSending={messages.isSending}
        onSend={messages.send}
      />
    </section>
  );
}
