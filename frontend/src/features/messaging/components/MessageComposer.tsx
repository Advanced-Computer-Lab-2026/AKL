import { SendHorizontal } from "lucide-react";
import * as React from "react";

import { Button } from "@/components/ui/button";

interface MessageComposerProps {
  canPost: boolean;
  /** Why nobody can send, shown instead of the box. */
  closedMessage: string | null;
  isSending: boolean;
  /** Resolves true when the message was sent, so the box can clear. */
  onSend: (body: string) => Promise<boolean>;
}

/** The box at the foot of a chat. Enter sends, Shift+Enter starts a new line. */
export function MessageComposer({
  canPost,
  closedMessage,
  isSending,
  onSend,
}: MessageComposerProps) {
  const [text, setText] = React.useState("");

  if (!canPost) {
    return (
      <p className="shrink-0 border-t border-border px-4 py-3 text-sm text-muted-foreground">
        {closedMessage ?? "You can't send messages in this chat."}
      </p>
    );
  }

  const submit = async () => {
    const body = text.trim();
    if (!body || isSending) return;
    if (await onSend(body)) setText("");
  };

  return (
    <form
      className="flex shrink-0 items-end gap-2 border-t border-border p-3"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <textarea
        aria-label="Message"
        rows={1}
        maxLength={2000}
        value={text}
        placeholder="Write a message"
        className="max-h-32 min-h-10 flex-1 resize-none field-sizing-content rounded-container border border-input bg-background px-3 py-2 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.shiftKey) {
            event.preventDefault();
            void submit();
          }
        }}
      />
      <Button
        type="submit"
        size="icon-lg"
        aria-label="Send message"
        disabled={isSending || !text.trim()}
      >
        <SendHorizontal aria-hidden="true" />
      </Button>
    </form>
  );
}
