import * as React from "react";
import { SquarePen, X } from "lucide-react";

import type { KhanaInstance } from "@/lib/khana";
import { cn } from "@/lib/utils";

import type { Suggestion } from "../pages";
import { revealDelay } from "../reveal";
import type { AssistantRevertInfo, ChatEntry } from "../types";
import { AskBar } from "./AskBar";
import { NottaMascot } from "./NottaMascot";
import { SpeechBubble } from "./SpeechBubble";

interface AssistantPanelProps {
  id: string;
  isOpen: boolean;
  mascotRef: React.RefObject<KhanaInstance | null>;
  inputRef: React.RefObject<HTMLInputElement | null>;
  /** The box No'ta is drawn in, which flies to and from the launcher. */
  mascotBoxRef: React.RefObject<HTMLDivElement | null>;
  entries: readonly ChatEntry[];
  revealed: number;
  isThinking: boolean;
  suggestions: readonly Suggestion[];
  onAsk: (question: string) => void;
  onNewChat?: () => void;
  onRevert?: (revert: AssistantRevertInfo) => void;
  revertingSnapshotId?: string | null;
  onClose: () => void;
  className?: string;
}

/**
 * The open look of the dock's morphing box: No'ta on a timetable backdrop, the
 * bubble, and the ask bar. The box draws the corners, border and shadow.
 */
export function AssistantPanel({
  id,
  isOpen,
  mascotRef,
  inputRef,
  mascotBoxRef,
  entries,
  revealed,
  isThinking,
  suggestions,
  onAsk,
  onNewChat,
  onRevert,
  revertingSnapshotId,
  onClose,
  className,
}: AssistantPanelProps) {
  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key !== "Escape") return;
    e.stopPropagation();
    onClose();
  }

  return (
    <section
      id={id}
      role="dialog"
      aria-label="No'ta, the Jadwal assistant"
      inert={!isOpen}
      data-open={isOpen}
      onKeyDown={handleKeyDown}
      className={cn(
        "notta-panel w-[min(24.5rem,calc(100vw-1.5rem))] shrink-0 bg-(--notta-stage) text-card-foreground max-sm:w-[calc(100vw-1rem-2px)]",
        className,
      )}
    >
      <div className="notta-stage-grid relative h-58">
        <p
          style={revealDelay(140)}
          className="notta-reveal absolute start-4 top-3 flex items-center gap-2 text-sm font-semibold text-(--notta-stage-foreground)"
        >
          No&apos;ta
        </p>
        {onNewChat && (
          <button
            type="button"
            aria-label="New chat"
            title="New chat"
            disabled={isThinking}
            onClick={onNewChat}
            style={revealDelay(160)}
            className="notta-reveal absolute end-11 top-0.5 grid size-11 cursor-pointer place-items-center rounded-full text-(--notta-stage-foreground) outline-none hover:bg-(--notta-stage-foreground)/10 focus-visible:ring-3 focus-visible:ring-ring/60 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <SquarePen className="size-4.5" aria-hidden="true" />
          </button>
        )}
        <button
          type="button"
          aria-label="Close assistant"
          title="Close assistant"
          onClick={onClose}
          style={revealDelay(180)}
          className="notta-reveal absolute end-1 top-0.5 grid size-11 cursor-pointer place-items-center rounded-full text-(--notta-stage-foreground) outline-none hover:bg-(--notta-stage-foreground)/10 focus-visible:ring-3 focus-visible:ring-ring/60"
        >
          <X className="size-5" aria-hidden="true" />
        </button>
        <NottaMascot
          instanceRef={mascotRef}
          inputRef={inputRef}
          boxRef={mascotBoxRef}
          className="absolute start-1 bottom-0 h-45 w-40"
        />
        <SpeechBubble
          className="notta-bubble-pop absolute start-41 end-4 top-12"
          entries={entries}
          revealed={revealed}
          isThinking={isThinking}
          onLinkClick={onClose}
          onRevert={onRevert}
          revertingSnapshotId={revertingSnapshotId}
        />
      </div>
      <AskBar inputRef={inputRef} suggestions={suggestions} onAsk={onAsk} />
      <p className="sr-only" aria-live="polite">
        {isThinking ? "" : entries.at(-1)?.reply.text}
      </p>
    </section>
  );
}
