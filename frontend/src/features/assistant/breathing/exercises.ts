export type PhaseKind = "in" | "hold" | "out";

export interface Phase {
  kind: PhaseKind;
  label: string;
  seconds: number;
}

export interface Exercise {
  id: string;
  name: string;
  /** What it feels like, shown on its button. */
  blurb: string;
  phases: readonly Phase[];
  /** Set for a short exercise that always runs this many rounds. */
  fixedRounds?: number;
}

const inhale = (seconds: number): Phase => ({ kind: "in", label: "Breathe in", seconds });
const hold = (seconds: number): Phase => ({ kind: "hold", label: "Hold", seconds });
const exhale = (seconds: number): Phase => ({ kind: "out", label: "Breathe out", seconds });

export const EXERCISES: readonly Exercise[] = [
  {
    id: "calm",
    name: "Calm breath",
    blurb: "In 4, out 6. Everyday calm.",
    phases: [inhale(4), exhale(6)],
  },
  {
    id: "box",
    name: "Box breathing",
    blurb: "In 4, hold 4, out 4, hold 4. Focus before an exam.",
    phases: [inhale(4), hold(4), exhale(4), hold(4)],
  },
  {
    id: "478",
    name: "4-7-8",
    blurb: "In 4, hold 7, out 8. Winding down.",
    phases: [inhale(4), hold(7), exhale(8)],
  },
  {
    id: "quick",
    name: "Quick reset",
    blurb: "Three slow breaths, about 20 seconds.",
    phases: [inhale(3), exhale(3)],
    fixedRounds: 3,
  },
];

/** How long a session can run, in seconds. */
export const LENGTHS = [60, 120, 180] as const;

export const cycleSeconds = (exercise: Exercise) =>
  exercise.phases.reduce((sum, phase) => sum + phase.seconds, 0);

/** Rounds that fit the chosen length, at least one. */
export function roundsFor(exercise: Exercise, seconds: number): number {
  if (exercise.fixedRounds) return exercise.fixedRounds;
  return Math.max(1, Math.round(seconds / cycleSeconds(exercise)));
}

/** How full the lungs are during a phase: 1 after breathing in, lower after breathing out. */
export function levelAt(exercise: Exercise, index: number): number {
  const { phases } = exercise;
  for (let n = 0, i = index; n < phases.length; n += 1, i = (i - 1 + phases.length) % phases.length) {
    if (phases[i].kind === "in") return 1;
    if (phases[i].kind === "out") return 0.55;
  }
  return 0.55;
}
