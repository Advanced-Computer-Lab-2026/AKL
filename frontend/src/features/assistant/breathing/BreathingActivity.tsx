import * as React from "react";
import { Button } from "@/components/ui/button";
import { GAMES, type GameId } from "../games/catalogue";
import { EXERCISES, LENGTHS, roundsFor, type Exercise } from "./exercises";

type Stage =
  | { name: "menu" }
  | { name: "pick" }
  | { name: "games" }
  | { name: "length"; exercise: Exercise };

interface BreathingActivityProps {
  /** Starts the exercise, which takes over the whole panel. */
  onStart: (exercise: Exercise, rounds: number) => void;
  /** Starts a game, which takes over the whole panel. */
  onPlay: (game: GameId) => void;
}

const minutes = (seconds: number) => `${seconds / 60} min`;

/** The buttons under No'ta's "what would you like to do" reply, and the exercise itself. */
export function BreathingActivity({ onStart, onPlay }: BreathingActivityProps) {
  const [stage, setStage] = React.useState<Stage>({ name: "menu" });

  if (stage.name === "menu") {
    return (
      <div className="flex flex-wrap gap-2">
        <Button size="sm" onClick={() => setStage({ name: "pick" })}>
          Breathe with me
        </Button>
        <Button size="sm" variant="outline" onClick={() => setStage({ name: "games" })}>
          Play a game
        </Button>
      </div>
    );
  }

  if (stage.name === "pick") {
    return (
      <div className="flex flex-col gap-2" role="group" aria-label="Choose a breathing exercise">
        {EXERCISES.map((exercise) => (
          <button
            key={exercise.id}
            type="button"
            onClick={() =>
              exercise.fixedRounds
                ? onStart(exercise, exercise.fixedRounds)
                : setStage({ name: "length", exercise })
            }
            className="flex cursor-pointer flex-col rounded-control border border-border bg-background px-3 py-2 text-left outline-none transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <span className="font-semibold">{exercise.name}</span>
            <span className="text-xs text-muted-foreground">{exercise.blurb}</span>
          </button>
        ))}
      </div>
    );
  }

  if (stage.name === "games") {
    return (
      <div className="flex flex-col gap-2" role="group" aria-label="Choose a game">
        {GAMES.map((game) => (
          <button
            key={game.id}
            type="button"
            onClick={() => onPlay(game.id)}
            className="flex cursor-pointer flex-col rounded-control border border-border bg-background px-3 py-2 text-left outline-none transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <span className="font-semibold">{game.name}</span>
            <span className="text-xs text-muted-foreground">{game.blurb}</span>
          </button>
        ))}
      </div>
    );
  }

  if (stage.name === "length") {
    const { exercise } = stage;
    return (
      <div className="flex flex-col gap-2">
        <p className="text-xs text-muted-foreground">How long, for {exercise.name}?</p>
        <div className="flex flex-wrap gap-2">
          {LENGTHS.map((seconds) => (
            <Button
              key={seconds}
              size="sm"
              variant="outline"
              onClick={() => {
                onStart(exercise, roundsFor(exercise, seconds));
                setStage({ name: "pick" });
              }}
            >
              {minutes(seconds)}
            </Button>
          ))}
        </div>
      </div>
    );
  }

  return null;
}
