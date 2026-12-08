import * as React from "react";
import { Link } from "react-router";

import { cn } from "@/lib/utils";

import type { ChatEntry } from "../types";
import { ChatEntryText } from "./ChatEntryText";

interface SpeechBubbleProps {
  entries: readonly ChatEntry[];
  /** Characters of the newest reply typed out so far. */
  revealed: number;
  isThinking: boolean;
  onLinkClick: () => void;
  className?: string;
}

/** How close to the bottom (px) still counts as "reading the latest reply". */
const STICK_THRESHOLD = 24;

/**
 * No'ta's speech bubble. It keeps the whole conversation and scrolls: it
 * follows the reply being typed unless you have scrolled up to read older ones.
 */
export function SpeechBubble({
  entries,
  revealed,
  isThinking,
  onLinkClick,
  className,
}: SpeechBubbleProps) {
  const scrollRef = React.useRef<HTMLDivElement>(null);
  const stickRef = React.useRef(true);

  // A new question or reply always brings the bottom back into view.
  React.useLayoutEffect(() => {
    stickRef.current = true;
  }, [entries.length, isThinking]);

  React.useLayoutEffect(() => {
    const el = scrollRef.current;
    if (el && stickRef.current) el.scrollTop = el.scrollHeight;
  }, [entries.length, isThinking, revealed]);

  function handleScroll() {
    const el = scrollRef.current;
    if (!el) return;
    stickRef.current =
      el.scrollHeight - el.scrollTop - el.clientHeight < STICK_THRESHOLD;
  }

  return (
    <div className={cn("relative", className)}>
      <svg
        className="absolute -start-8 top-10 h-16 w-14 overflow-visible rtl:-scale-x-100"
        viewBox="0 0 46 52"
        aria-hidden="true"
      >
        <path
          className="fill-(--notta-bubble)"
          d="M44 2 C33 6 22 16 14 30 C10 37 6 42 1 47 C9 47 18 43 26 37 C32 33 38 30 44 29 Z"
        />
      </svg>
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        role="region"
        aria-label="No'ta's replies"
        tabIndex={0}
        className="notta-bubble-scroll relative max-h-41 min-h-21 overflow-y-auto overscroll-contain rounded-large bg-(--notta-bubble) px-4 py-3 text-[0.9375rem] leading-snug text-(--notta-bubble-foreground) outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <ol className="flex flex-col gap-3">
          {entries.map((entry, i) => {
            const isLatest = i === entries.length - 1;
            const shown = isLatest ? revealed : entry.reply.text.length;
            const { link } = entry.reply;
            return (
              <li
                key={entry.id}
                className={cn("flex flex-col gap-1", !isLatest && "opacity-75")}
              >
                <ChatEntryText entry={entry} shown={shown} />
                {link && shown >= entry.reply.text.length && (
                  <Link
                    to={link.to}
                    onClick={onLinkClick}
                    className="w-fit font-semibold underline underline-offset-3"
                  >
                    {link.label}
                  </Link>
                )}
              </li>
            );
          })}
        </ol>
        {isThinking && (
          <span className="flex gap-1 py-2" aria-label="No'ta is thinking">
            <i className="notta-typing-dot" />
            <i className="notta-typing-dot" />
            <i className="notta-typing-dot" />
          </span>
        )}
      </div>
    </div>
  );
}
