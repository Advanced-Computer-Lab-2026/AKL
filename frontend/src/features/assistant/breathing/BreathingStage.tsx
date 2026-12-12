import * as React from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, Volume2, VolumeX } from "lucide-react";

import { Button } from "@/components/ui/button";
import { mountKhana, type KhanaInstance } from "@/lib/khana";

import { chime } from "./chime";
import { levelAt, type Exercise } from "./exercises";

interface Position {
  round: number;
  index: number;
  left: number;
}

interface BreathingStageProps {
  exercise: Exercise;
  rounds: number;
  /** Back to No'ta's chat. */
  onExit: () => void;
}

/** How big the orb is with full lungs and with empty ones. */
const FULL = 1;
const EMPTY = 0.6;

/**
 * The exercise, filling No'ta's whole panel: an orb that swells as you breathe
 * in and settles as you breathe out, with a chime for each, while No'ta sits on
 * the box's top border, outside it, and breathes along.
 */
export function BreathingStage(props: BreathingStageProps) {
  const [run, setRun] = React.useState(0);
  return <BreathingRun key={run} {...props} onAgain={() => setRun((r) => r + 1)} />;
}

function BreathingRun({
  exercise,
  rounds,
  onExit,
  onAgain,
}: BreathingStageProps & { onAgain: () => void }) {
  const { phases } = exercise;
  const boxRef = React.useRef<HTMLDivElement>(null);
  const mascotRef = React.useRef<KhanaInstance | null>(null);
  const exitRef = React.useRef<HTMLButtonElement>(null);
  // The dock's outer element: No'ta stands on the box's border, outside what clips it.
  const [host, setHost] = React.useState<HTMLElement | null>(null);
  const findHost = React.useCallback((el: HTMLElement | null) => {
    if (el) setHost(el.closest("aside"));
  }, []);
  const [pos, setPos] = React.useState<Position>({ round: 0, index: 0, left: phases[0].seconds });
  const [started, setStarted] = React.useState(false);
  const [muted, setMuted] = React.useState(false);
  const mutedRef = React.useRef(muted);
  const finished = pos.round >= rounds;

  React.useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  // No'ta himself, big. He follows your pointer and can be petted like anywhere else.
  React.useEffect(() => {
    const container = boxRef.current;
    if (!host || !container) return undefined;
    const instance = mountKhana(container, { followPointer: true, liftOnWrong: false });
    mascotRef.current = instance;
    return () => {
      mascotRef.current = null;
      instance.destroy();
    };
  }, [host]);

  React.useEffect(() => {
    exitRef.current?.focus();
  }, []);

  // The short delay lets the first breath in animate.
  React.useEffect(() => {
    const begin = window.setTimeout(() => setStarted(true), 60);
    return () => window.clearTimeout(begin);
  }, []);

  React.useEffect(() => {
    if (!started || finished) return undefined;
    const timer = window.setInterval(() => {
      setPos((p) => {
        if (p.left > 1) return { ...p, left: p.left - 1 };
        if (p.index + 1 < phases.length) {
          return { ...p, index: p.index + 1, left: phases[p.index + 1].seconds };
        }
        if (p.round + 1 < rounds) return { round: p.round + 1, index: 0, left: phases[0].seconds };
        return { round: rounds, index: 0, left: 0 };
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [started, finished, phases, rounds]);

  // Each new phase: a chime; No'ta shuts his eyes to breathe in and opens his mouth to breathe out.
  React.useEffect(() => {
    if (!started) return;
    const mascot = mascotRef.current;
    if (finished) {
      mascot?.success();
      return;
    }
    const phase = phases[pos.index];
    if (phase.kind !== "hold" && !mutedRef.current) chime(phase.kind);
    mascot?.breathe(phase.kind);
  }, [started, finished, phases, pos.round, pos.index]);

  const phase = phases[Math.min(pos.index, phases.length - 1)];
  const full = started && !finished && levelAt(exercise, pos.index) === 1;
  const scale = full || finished ? FULL : EMPTY;

  return (
    <div
      role="region"
      aria-label={`${exercise.name} breathing exercise`}
      onKeyDown={(e) => {
        if (e.key !== "Escape") return;
        e.stopPropagation();
        onExit();
      }}
      className="absolute inset-0 z-10 flex flex-col bg-(--notta-stage) text-(--notta-stage-foreground)"
    >
      <div className="flex h-13 shrink-0 items-center justify-between px-4">
        <Button
          ref={exitRef}
          size="sm"
          variant="ghost"
          onClick={onExit}
          className="-ms-2 text-(--notta-stage-foreground) hover:bg-(--notta-stage-foreground)/10 hover:text-(--notta-stage-foreground)"
        >
          <ArrowLeft aria-hidden="true" />
          Back to chat
        </Button>
        <Button
          size="icon"
          variant="ghost"
          aria-pressed={muted}
          aria-label={muted ? "Turn the chime on" : "Turn the chime off"}
          onClick={() => setMuted((m) => !m)}
          className="text-(--notta-stage-foreground) hover:bg-(--notta-stage-foreground)/10 hover:text-(--notta-stage-foreground)"
        >
          {muted ? <VolumeX aria-hidden="true" /> : <Volume2 aria-hidden="true" />}
        </Button>
      </div>

      <span ref={findHost} hidden />
      {host &&
        createPortal(
          <div
            aria-hidden="true"
            data-up={started}
            className="pointer-events-auto absolute start-1/2 bottom-full -mb-px size-36 origin-bottom -translate-x-1/2 scale-75 opacity-0 transition-[opacity,transform] duration-700 ease-out select-none data-[up=true]:scale-100 data-[up=true]:opacity-100 motion-reduce:scale-100 motion-reduce:opacity-100 motion-reduce:transition-none max-sm:size-28"
          >
            <div ref={boxRef} className="size-full" />
          </div>,
          host,
        )}

      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-6 px-6 pb-8">
        <div className="relative grid size-56 place-items-center max-sm:size-48">
          <span
            aria-hidden="true"
            className="absolute inset-0 rounded-full border border-(--notta-stage-foreground)/20"
          />
          <span
            aria-hidden="true"
            style={
              {
                "--breath-scale": scale,
                transitionDuration: finished || phase.kind === "hold" ? "0.6s" : `${phase.seconds}s`,
              } as React.CSSProperties
            }
            className="absolute inset-6 scale-(--breath-scale) rounded-full bg-(--khana-body) transition-transform ease-in-out motion-reduce:scale-100 motion-reduce:transition-none"
          />
          <div className="relative flex flex-col items-center text-(--khana-ink)">
            <span className="text-sm font-semibold">{finished ? "Done" : phase.label}</span>
            {!finished && <span className="font-heading text-4xl tabular-nums">{pos.left}</span>}
          </div>
        </div>

        {finished ? (
          <div className="flex flex-col items-center gap-3 text-center">
            <p className="font-heading text-2xl">Nice. Feel any lighter?</p>
            <div className="flex gap-2">
              <Button
                size="sm"
                onClick={onAgain}
                className="bg-(--khana-body) text-(--khana-ink) hover:bg-(--khana-body)/85"
              >
                Go again
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={onExit}
                className="border-(--notta-stage-foreground)/40 bg-transparent text-(--notta-stage-foreground) hover:bg-(--notta-stage-foreground)/10 hover:text-(--notta-stage-foreground)"
              >
                Back to chat
              </Button>
            </div>
          </div>
        ) : (
          <p className="text-xs tabular-nums opacity-70">
            {exercise.name} · round {Math.min(pos.round + 1, rounds)} of {rounds}
          </p>
        )}
        <p className="sr-only" aria-live="polite">
          {finished ? "Finished" : phase.label}
        </p>
      </div>
    </div>
  );
}
