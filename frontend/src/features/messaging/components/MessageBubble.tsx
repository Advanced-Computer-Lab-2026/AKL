import { cn } from "@/lib/utils";

import type { ChatMessage } from "../types";

interface MessageBubbleProps {
  message: ChatMessage;
  isMine: boolean;
  /** Group chats name who wrote each message. */
  showSender: boolean;
}

const timeOf = (iso: string) =>
  new Date(iso).toLocaleString([], {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });

/** One message, mine on the right. */
export function MessageBubble({
  message,
  isMine,
  showSender,
}: MessageBubbleProps) {
  return (
    <li
      className={cn(
        "flex flex-col gap-1",
        isMine ? "items-end" : "items-start",
      )}
    >
      {showSender && !isMine && (
        <span className="px-1 text-xs font-semibold text-muted-foreground">
          {message.senderName}
        </span>
      )}
      <p
        className={cn(
          "max-w-[85%] whitespace-pre-wrap break-words rounded-large px-3 py-2 text-pretty",
          isMine
            ? "bg-primary text-primary-foreground"
            : "bg-muted text-foreground",
        )}
      >
        {message.body}
      </p>
      <time
        dateTime={message.createdAt}
        className="px-1 text-xs text-muted-foreground"
      >
        {timeOf(message.createdAt)}
      </time>
    </li>
  );
}
