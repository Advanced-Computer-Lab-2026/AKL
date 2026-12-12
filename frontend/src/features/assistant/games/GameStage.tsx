import * as React from "react";
import { ArrowLeft, Volume2, VolumeX } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { KhanaInstance } from "@/lib/khana";

import { GAMES, type GameId } from "./catalogue";
import { CanvasGame } from "./CanvasGame";
import type { Env, MakeEngine } from "./engine";
import { makeFlap } from "./flap";
import { MemoryGame } from "./MemoryGame";
import { makeNotes } from "./notes";
import { NottaPerch } from "./NottaPerch";
import { playSfx, type Sfx } from "./sfx";
import { makeStack } from "./stack";

interface GameStageProps {
  gameId: GameId;
  /** Back to No'ta's chat. */
  onExit: () => void;
}

const ENGINES: Partial<Record<GameId, MakeEngine>> = {
  stack: makeStack,
  notes: makeNotes,
  flap: makeFlap,
};

const quietButton =
  "text-(--notta-stage-foreground) hover:bg-(--notta-stage-foreground)/10 hover:text-(--notta-stage-foreground)";

/** A game filling No'ta's panel, with him on the box's border reacting to how it goes. */
export function GameStage(props: GameStageProps) {
  const [run, setRun] = React.useState(0);
  return <GameRun key={run} {...props} onAgain={() => setRun((r) => r + 1)} />;
}

function GameRun({ gameId, onExit, onAgain }: GameStageProps & { onAgain: () => void }) {
  const info = GAMES.find((g) => g.id === gameId)!;
  const [muted, setMuted] = React.useState(false);
  const [result, setResult] = React.useState<string | null>(null);
  const mutedRef = React.useRef(muted);
  const mascotRef = React.useRef<KhanaInstance | null>(null);
  const exitRef = React.useRef<HTMLButtonElement>(null);

  React.useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);
  React.useEffect(() => {
    exitRef.current?.focus();
  }, []);

  // Stable for the life of the run, so the canvas game never restarts.
  const env = React.useMemo<Omit<Env, "ctx" | "colors">>(
    () => ({
      sfx: (kind: Sfx) => {
        if (!mutedRef.current) playSfx(kind);
      },
      react: (mood) => {
        if (mood === "happy") mascotRef.current?.success(900);
        else mascotRef.current?.wrong(700);
      },
      end: (summary) => setResult(summary),
    }),
    [],
  );

  const make = ENGINES[gameId];

  return (
    <div
      role="region"
      aria-label={info.name}
      onKeyDown={(e) => {
        if (e.key !== "Escape") return;
        e.stopPropagation();
        onExit();
      }}
      className="absolute inset-0 z-10 flex flex-col bg-(--notta-stage) text-(--notta-stage-foreground)"
    >
      <NottaPerch mascotRef={mascotRef} />
      <div className="flex h-13 shrink-0 items-center justify-between px-4">
        <Button ref={exitRef} size="sm" variant="ghost" onClick={onExit} className={`-ms-2 ${quietButton}`}>
          <ArrowLeft aria-hidden="true" />
          Back to chat
        </Button>
        <p className="font-heading text-lg">{info.name}</p>
        <Button
          size="icon"
          variant="ghost"
          aria-pressed={muted}
          aria-label={muted ? "Turn the sounds on" : "Turn the sounds off"}
          onClick={() => setMuted((m) => !m)}
          className={quietButton}
        >
          {muted ? <VolumeX aria-hidden="true" /> : <Volume2 aria-hidden="true" />}
        </Button>
      </div>

      {result !== null ? (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 px-6 pb-8 text-center">
          <p className="font-heading text-3xl">{result}</p>
          <div className="flex gap-2">
            <Button
              size="sm"
              onClick={onAgain}
              className="bg-(--khana-body) text-(--khana-ink) hover:bg-(--khana-body)/85"
            >
              Play again
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={onExit}
              className={`border-(--notta-stage-foreground)/40 bg-transparent ${quietButton}`}
            >
              Back to chat
            </Button>
          </div>
        </div>
      ) : make ? (
        <div className="flex min-h-0 flex-1 px-4 pb-4">
          <CanvasGame make={make} env={env} label={`${info.name}. ${info.blurb}`} />
        </div>
      ) : (
        <MemoryGame env={env} />
      )}
      <p className="sr-only" aria-live="polite">
        {result ?? ""}
      </p>
    </div>
  );
}
