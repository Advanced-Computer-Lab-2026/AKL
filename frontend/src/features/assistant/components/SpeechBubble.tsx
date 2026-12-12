import * as React from "react";
import { ArrowUpRight, RotateCcw } from "lucide-react";
import { Link } from "react-router";

import { cn } from "@/lib/utils";

import type { AssistantRevertInfo, ChatEntry, PendingActionPrompt } from "../types";
import { BreathingActivity } from "../breathing/BreathingActivity";
import type { Exercise } from "../breathing/exercises";
import type { GameId } from "../games/catalogue";
import { AssistantMarkdown } from "./AssistantMarkdown";
import { CheckInButtons } from "./CheckInButtons";
import { PendingActionButtons } from "./PendingActionButtons";

interface SpeechBubbleProps {
  entries: readonly ChatEntry[];
  /** Characters of the newest reply typed out so far. */
  revealed: number;
  isThinking: boolean;
  onLinkClick: () => void;
  onStartBreathing?: (exercise: Exercise, rounds: number) => void;
  onStartGame?: (game: GameId) => void;
  onRevert?: (revert: AssistantRevertInfo) => void;
  revertingSnapshotId?: string | null;
  /** A change waiting for the user: Confirm and Cancel go under the latest reply. */
  pendingAction?: PendingActionPrompt | null;
  /** Yes or No to No'ta's check-in question. */
  onCheckIn?: (yes: boolean) => void;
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
  onStartBreathing,
  onStartGame,
  onRevert,
  revertingSnapshotId,
  pendingAction,
  onCheckIn,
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
    <div className={cn("relative flex min-h-0 flex-1 flex-col", className)}>
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        role="region"
        aria-label="No'ta's replies"
        tabIndex={0}
        className="notta-bubble-scroll flex flex-1 flex-col overflow-y-auto overscroll-contain px-4 py-4 text-[0.9375rem] leading-relaxed outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        {/* mt-auto stacks a short chat at the bottom, next to No'ta's head; a long one still scrolls. */}
        <ol className="mt-auto flex flex-col gap-4">
          {entries.map((entry, i) => {
            const isLatest = i === entries.length - 1;
            const shown = isLatest ? revealed : entry.reply.text.length;
            const isFullyShown = shown >= entry.reply.text.length;
            const { link, links, revert, activity } = entry.reply;
            const actionLinks =
              links && links.length > 0 ? links : link ? [link] : [];
            const isReverting =
              Boolean(revert) && revertingSnapshotId === revert?.snapshotId;

            return (
              <li key={entry.id} className="flex flex-col gap-2.5">
                {entry.question && (
                  <div className="notta-msg-in max-w-[82%] self-end rounded-2xl rounded-br-sm bg-primary px-4 py-2.5 text-sm leading-snug text-primary-foreground shadow-xs">
                    <p className="whitespace-pre-line">{entry.question}</p>
                  </div>
                )}
                {!entry.pending && (
                  <div className="notta-msg-in notta-reply relative flex max-w-[90%] flex-col gap-2 self-start rounded-2xl rounded-bl-sm border border-border/70 bg-card px-4 py-3 text-sm leading-relaxed text-card-foreground shadow-xs">
                    <AssistantMarkdown
                      text={entry.reply.text.slice(0, shown)}
                      onLinkClick={onLinkClick}
                    />
                    {actionLinks.length > 0 && isFullyShown && (
                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {actionLinks.map((actionLink) => (
                          <Link
                            key={`${actionLink.to}:${actionLink.label}`}
                            to={actionLink.to}
                            onClick={onLinkClick}
                            className="inline-flex items-center gap-1 rounded-full border border-border bg-background px-2.5 py-1 text-xs font-semibold text-foreground transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            <span>{actionLink.label}</span>
                            <ArrowUpRight className="size-3 opacity-70" aria-hidden="true" />
                          </Link>
                        ))}
                      </div>
                    )}
                    {pendingAction && isLatest && isFullyShown && !isThinking && (
                      <PendingActionButtons prompt={pendingAction} />
                    )}
                    {activity === "check-in" && onCheckIn && isLatest && isFullyShown && !isThinking && (
                      <CheckInButtons onAnswer={onCheckIn} />
                    )}
                    {activity === "break" && onStartBreathing && onStartGame && isFullyShown && (
                      <BreathingActivity onStart={onStartBreathing} onPlay={onStartGame} />
                    )}
                    {revert && isFullyShown && (
                      <div className="pt-0.5">
                        {revert.reverted ? (
                          <span className="text-xs font-medium opacity-65">
                            Changes reverted
                          </span>
                        ) : (
                          onRevert && (
                            <button
                              type="button"
                              disabled={isReverting}
                              onClick={() => onRevert(revert)}
                              className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-border px-2 py-0.5 text-xs font-semibold transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              <RotateCcw className="size-3" aria-hidden="true" />
                              {isReverting ? "Reverting…" : "Revert changes"}
                            </button>
                          )
                        )}
                      </div>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ol>
        {isThinking && (
          <div className="notta-msg-in notta-reply relative mt-3 w-fit self-start rounded-2xl rounded-bl-sm border border-border/70 bg-card px-4 py-2.5 shadow-xs">
            <span className="flex items-center gap-1.5 py-1" aria-label="No'ta is thinking">
              <i className="notta-typing-dot" />
              <i className="notta-typing-dot" />
              <i className="notta-typing-dot" />
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
