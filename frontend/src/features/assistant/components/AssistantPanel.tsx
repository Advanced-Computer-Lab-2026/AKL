import * as React from "react";
import { SquarePen, X } from "lucide-react";

import type { KhanaInstance } from "@/lib/khana";
import { cn } from "@/lib/utils";

import type { QuickAction } from "../activity";
import type { Suggestion } from "../pages";
import { BreathingStage } from "../breathing/BreathingStage";
import type { Exercise } from "../breathing/exercises";
import type { GameId } from "../games/catalogue";
import { GameStage } from "../games/GameStage";
import { revealDelay } from "../reveal";
import type { AssistantRevertInfo, ChatEntry, PendingActionPrompt } from "../types";
import { AskBar } from "./AskBar";
import { NottaMascot } from "./NottaMascot";
import { QuickActions } from "./QuickActions";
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
  /** Suggestions above No'ta's head; left out when not given. */
  quickActions?: readonly QuickAction[];
  /** False while the quick actions are only starter pages, before any history. */
  quickActionsFromActivity?: boolean;
  onAsk: (question: string) => void;
  /** Opens a page from a quick action. */
  onOpenPage?: (to: string) => void;
  /** Yes or No to No'ta's "want me to check if anything needs you?". */
  onCheckIn?: (yes: boolean) => void;
  onStop?: () => void;
  onNewChat?: () => void;
  onRevert?: (revert: AssistantRevertInfo) => void;
  revertingSnapshotId?: string | null;
  /** A change No'ta is waiting on the user to confirm. */
  pendingAction?: PendingActionPrompt | null;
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
  quickActions = [],
  quickActionsFromActivity = false,
  onAsk,
  onOpenPage,
  onCheckIn,
  onStop,
  onNewChat,
  onRevert,
  revertingSnapshotId,
  pendingAction,
  onClose,
  className,
}: AssistantPanelProps) {
  const [breathing, setBreathing] = React.useState<{ exercise: Exercise; rounds: number } | null>(null);
  const [game, setGame] = React.useState<GameId | null>(null);
  const takeover = breathing !== null || game !== null;

  /** Closing the panel ends the exercise. */
  function closePanel() {
    setBreathing(null);
    setGame(null);
    onClose();
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key !== "Escape") return;
    e.stopPropagation();
    closePanel();
  }

  return (
    <section
      id={id}
      role="dialog"
      aria-label="No'ta, the Jadwal assistant"
      inert={!isOpen}
      data-open={isOpen}
      data-assistant-panel="true"
      onKeyDown={handleKeyDown}
      className={cn(
        "notta-panel relative flex h-[min(40rem,calc(100svh-5rem))] w-[min(48rem,calc(100vw-1.5rem))] shrink-0 flex-col bg-background text-foreground transition-opacity duration-150 max-sm:h-[min(36rem,calc(100svh-4rem))] max-sm:w-[calc(100vw-1rem-2px)]",
        isOpen ? "opacity-100" : "pointer-events-none opacity-0",
        // No'ta stands on the box while breathing, so the box leaves room for him.
        takeover &&
          "h-[min(40rem,calc(100svh-14rem))] max-sm:h-[min(36rem,calc(100svh-13rem))]",
        className,
      )}
    >
      <header className="flex h-13 shrink-0 items-center justify-between border-b border-border/70 bg-(--notta-stage) px-4 text-(--notta-stage-foreground)">
        <span
          style={revealDelay(140)}
          className="notta-reveal font-heading text-base font-semibold"
        >
          No&apos;ta
        </span>
        <div className="flex items-center gap-0.5">
          {onNewChat && (
            <button
              type="button"
              aria-label="New chat"
              title="New chat"
              disabled={isThinking}
              onClick={onNewChat}
              style={revealDelay(160)}
              className="notta-reveal grid size-9 cursor-pointer place-items-center rounded-full text-(--notta-stage-foreground) outline-none hover:bg-(--notta-stage-foreground)/10 focus-visible:ring-3 focus-visible:ring-ring/60 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <SquarePen className="size-4.5" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            aria-label="Close assistant"
            title="Close assistant"
            onClick={closePanel}
            style={revealDelay(180)}
            className="notta-reveal grid size-9 cursor-pointer place-items-center rounded-full text-(--notta-stage-foreground) outline-none hover:bg-(--notta-stage-foreground)/10 focus-visible:ring-3 focus-visible:ring-ring/60"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>
      </header>
      <div className="flex min-h-0 flex-1">
        {/* No'ta stands on the left, on a timetable backdrop, facing his replies,
            with quick actions above his head. His box keeps the 8:9 shape
            (160x180) useHeroFlight measures him by. */}
        <div className="notta-stage-grid flex w-44 shrink-0 flex-col items-center border-e border-border/70 max-sm:w-24">
          {onOpenPage && (
            <QuickActions
              className="w-full max-sm:hidden"
              actions={quickActions}
              fromActivity={quickActionsFromActivity}
              isThinking={isThinking}
              onOpen={onOpenPage}
              onAsk={onAsk}
            />
          )}
          <NottaMascot
            instanceRef={mascotRef}
            inputRef={inputRef}
            boxRef={mascotBoxRef}
            className="mt-auto h-49.5 w-44 shrink-0 max-sm:h-27 max-sm:w-24"
          />
        </div>
        <SpeechBubble
          className="min-h-0 flex-1"
        entries={entries}
        revealed={revealed}
        isThinking={isThinking}
        onLinkClick={onClose}
        onStartBreathing={(exercise, rounds) => setBreathing({ exercise, rounds })}
        onStartGame={setGame}
        onRevert={onRevert}
          revertingSnapshotId={revertingSnapshotId}
          pendingAction={pendingAction}
          onCheckIn={onCheckIn}
        />
      </div>
      <AskBar
        inputRef={inputRef}
        suggestions={suggestions}
        isThinking={isThinking}
        onAsk={onAsk}
        onStop={onStop}
      />
      {isOpen && breathing && (
        <BreathingStage
          exercise={breathing.exercise}
          rounds={breathing.rounds}
          onExit={() => {
            setBreathing(null);
            inputRef.current?.focus();
          }}
        />
      )}
      {isOpen && game && (
        <GameStage
          gameId={game}
          onExit={() => {
            setGame(null);
            inputRef.current?.focus();
          }}
        />
      )}
      <p className="sr-only" aria-live="polite">
        {isThinking ? "" : entries.at(-1)?.reply.text}
      </p>
    </section>
  );
}
