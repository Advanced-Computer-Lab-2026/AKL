import { LogOut, Trash2 } from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";

import { deleteChat, leaveChat } from "../api";
import type { Conversation } from "../types";

interface ChatMenuProps {
  conversation: Conversation;
  /** The student left: the chat stays, but can't send or receive. */
  onLeft: () => void;
  /** The student deleted the chat. */
  onDeleted: () => void;
}

type Pending = "leave" | "delete" | null;

/** Students can stop receiving a chat (and still read it) or delete it with its history. */
export function ChatMenu({ conversation, onLeft, onDeleted }: ChatMenuProps) {
  const { token, user } = useAuth();
  const [pending, setPending] = React.useState<Pending>(null);
  const [isBusy, setIsBusy] = React.useState(false);

  if (user?.role !== "STUDENT") return null;

  const confirm = async () => {
    if (!token || !pending) return;
    setIsBusy(true);
    try {
      if (pending === "leave") {
        await leaveChat(token, conversation.id);
        toast.success("You left the chat. You can still read it.");
        onLeft();
      } else {
        await deleteChat(token, conversation.id);
        toast.success("The chat was deleted.");
        onDeleted();
      }
      setPending(null);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Something went wrong.",
      );
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <>
      {conversation.state === "ACTIVE" && (
        <Button
          variant="outline"
          size="icon-lg"
          aria-label="Leave chat"
          onClick={() => setPending("leave")}
        >
          <LogOut aria-hidden="true" />
        </Button>
      )}
      <Button
        variant="outline"
        size="icon-lg"
        aria-label="Delete chat"
        onClick={() => setPending("delete")}
      >
        <Trash2 aria-hidden="true" />
      </Button>
      <ConfirmDialog
        open={pending !== null}
        onOpenChange={(open) => !open && setPending(null)}
        title={pending === "leave" ? "Leave this chat?" : "Delete this chat?"}
        description={
          pending === "leave"
            ? "You'll stop getting new messages and can't send any. You can still read what's already here. This can't be undone."
            : "The chat and all its messages disappear for you, and you stop getting new ones. Other people keep theirs. This can't be undone."
        }
        confirmLabel={pending === "leave" ? "Leave chat" : "Delete chat"}
        isBusy={isBusy}
        onConfirm={confirm}
      />
    </>
  );
}
