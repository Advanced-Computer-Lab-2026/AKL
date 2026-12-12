export type GameId = "memory" | "stack" | "notes" | "flap";

export interface GameInfo {
  id: GameId;
  name: string;
  blurb: string;
}

export const GAMES: readonly GameInfo[] = [
  { id: "memory", name: "Memory match", blurb: "Find the six pairs in as few tries as you can." },
  { id: "stack", name: "Sage stack", blurb: "Tap to drop each block. Build the tallest tower." },
  { id: "notes", name: "Catch the notes", blurb: "Slide No'ta to catch the falling notes. Three misses and you're out." },
  { id: "flap", name: "Flappy No'ta", blurb: "Tap to flap through the gaps." },
];
