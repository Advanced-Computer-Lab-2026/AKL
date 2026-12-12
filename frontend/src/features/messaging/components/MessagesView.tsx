import * as React from "react";
import { toast } from "sonner";

import { ListEmptyState } from "@/components/ListEmptyState";
import { ResourceContent } from "@/components/ResourceContent";
import { useAuth } from "@/hooks/useAuth";
import { cn } from "@/lib/utils";

import { openAdvisingChat, openSessionChat } from "../api";
import { useChatSocket } from "../hooks/useChatSocket";
import { useConversations } from "../hooks/useConversations";
import type { OpenChatTarget } from "../types";
import { ChatPane } from "./ChatPane";
import { ConversationList } from "./ConversationList";

interface MessagesViewProps {
  /** The chat shown on the right, from the address. */
  activeId: string | undefined;
  /** A chat to open and jump to, e.g. from a "Message" button elsewhere. */
  target: OpenChatTarget;
  /** Shows a chat, replacing the address when it was opened from a link. */
  onSelect: (id: string | undefined, replace?: boolean) => void;
}

/** The chat list beside the open chat. */
export function MessagesView({ activeId, target, onSelect }: MessagesViewProps) {
  const { token } = useAuth();
  const socket = useChatSocket();
  const { state, reload, refresh, update } = useConversations(socket, activeId);
  const { sessionId, studentId, advisor } = target;

  React.useEffect(() => {
    if (!token || (!sessionId && !studentId && !advisor)) return;
    const opening = sessionId ? openSessionChat(token, sessionId) : openAdvisingChat(token, studentId);
    opening.then(
      (chat) => {
        refresh();
        onSelect(chat.id, true);
      },
      (error: unknown) => {
        toast.error(error instanceof Error ? error.message : "Couldn't open the chat.");
        onSelect(undefined, true);
      },
    );
    // Runs once for the link that brought the user here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, sessionId, studentId, advisor]);

  const clearUnread = React.useCallback(
    () =>
      update((rows) => rows.map((row) => (row.id === activeId ? { ...row, unread: 0 } : row))),
    [update, activeId],
  );

  return (
    <div className="grid min-h-0 flex-1 gap-4 lg:grid-cols-[20rem_minmax(0,1fr)]">
      {/* On phones the list and the open chat take turns: an open chat hides the list. */}
      <aside
        className={cn(
          "flex min-h-0 flex-col overflow-hidden rounded-2xl border border-border bg-card",
          activeId && "max-lg:hidden",
        )}
      >
        <ResourceContent state={state} onRetry={reload} loadingLabel="Loading chats">
          {(rows) => <ConversationList rows={rows} activeId={activeId} onSelect={onSelect} />}
        </ResourceContent>
      </aside>
      {state.status === "ready" && (
        <ActiveChat
          key={activeId}
          conversation={state.data.find((row) => row.id === activeId)}
          socket={socket}
          onRead={clearUnread}
          onChanged={refresh}
          onBack={() => onSelect(undefined)}
          onDeleted={() => {
            refresh();
            onSelect(undefined);
          }}
        />
      )}
    </div>
  );
}

type ActiveChatProps = Omit<React.ComponentProps<typeof ChatPane>, "conversation"> & {
  conversation: React.ComponentProps<typeof ChatPane>["conversation"] | undefined;
};

/** The open chat, or a hint to pick one. */
function ActiveChat({ conversation, ...rest }: ActiveChatProps) {
  if (!conversation) {
    return (
      <div className="hidden items-center justify-center rounded-2xl border border-dashed border-border lg:flex">
        <ListEmptyState size="compact" message="Choose a chat to start reading." />
      </div>
    );
  }
  return <ChatPane conversation={conversation} {...rest} />;
}
