import * as React from "react";
import { BookOpen, Calculator, Coffee, FlaskConical, Lightbulb, PenLine, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

import type { Env } from "./engine";

const ICONS: readonly LucideIcon[] = [BookOpen, Calculator, FlaskConical, PenLine, Coffee, Lightbulb];

type GameEnv = Omit<Env, "ctx" | "colors">;

function shuffled(): number[] {
  const deck = ICONS.flatMap((_, i) => [i, i]);
  for (let i = deck.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

/** Memory match: flip two cards at a time and find all six pairs. */
export function MemoryGame({ env }: { env: GameEnv }) {
  const [deck] = React.useState(shuffled);
  const [open, setOpen] = React.useState<number[]>([]);
  const [matched, setMatched] = React.useState<ReadonlySet<number>>(new Set());
  const [moves, setMoves] = React.useState(0);
  const timer = React.useRef<number | null>(null);

  React.useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    },
    [],
  );

  function flip(index: number) {
    if (open.length >= 2 || open.includes(index) || matched.has(index)) return;
    env.sfx("flip");
    const next = [...open, index];
    setOpen(next);
    if (next.length < 2) return;
    setMoves((m) => m + 1);
    const [a, b] = next;
    if (deck[a] === deck[b]) {
      const done = new Set(matched).add(a).add(b);
      timer.current = window.setTimeout(() => {
        setMatched(done);
        setOpen([]);
        env.sfx("match");
        env.react("happy");
        if (done.size === deck.length) env.end(`All pairs found in ${moves + 1} tries`);
      }, 450);
    } else {
      timer.current = window.setTimeout(() => {
        setOpen([]);
        env.sfx("miss");
        env.react("wrong");
      }, 800);
    }
  }

  return (
    <div className="flex min-h-0 w-full flex-1 flex-col items-center justify-center gap-4 px-6 pb-6">
      <p className="text-sm tabular-nums opacity-80">
        {moves} {moves === 1 ? "try" : "tries"} · {matched.size / 2} of {ICONS.length} pairs
      </p>
      <div className="grid w-full max-w-sm grid-cols-4 gap-2.5" role="group" aria-label="Memory cards">
        {deck.map((icon, index) => {
          const shown = open.includes(index) || matched.has(index);
          const Icon = ICONS[icon];
          return (
            <button
              key={index}
              type="button"
              aria-label={shown ? `Card ${index + 1}: ${Icon.displayName ?? "picture"}` : `Card ${index + 1}, face down`}
              aria-pressed={shown}
              onClick={() => flip(index)}
              className={cn(
                "grid aspect-square cursor-pointer place-items-center rounded-control border outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/60 motion-reduce:transition-none",
                matched.has(index)
                  ? "border-transparent bg-(--khana-body)/45 text-(--khana-ink)"
                  : shown
                    ? "border-transparent bg-(--khana-body) text-(--khana-ink)"
                    : "border-(--notta-stage-foreground)/25 bg-(--notta-stage-foreground)/10 hover:bg-(--notta-stage-foreground)/20",
              )}
            >
              {shown ? (
                <Icon className="size-7" aria-hidden="true" />
              ) : (
                <span aria-hidden="true" className="size-2.5 rotate-45 rounded-[2px] bg-(--khana-dot)" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
