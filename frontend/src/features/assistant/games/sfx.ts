let context: AudioContext | null = null;

export type Sfx = "flip" | "match" | "miss" | "drop" | "perfect" | "catch" | "lose" | "flap" | "point";

/** Each sound is a few soft notes: frequency, start offset and length, in seconds. */
const SOUNDS: Record<Sfx, readonly (readonly [number, number, number])[]> = {
  flip: [[440, 0, 0.08]],
  match: [[523, 0, 0.1], [784, 0.09, 0.2]],
  miss: [[220, 0, 0.18]],
  drop: [[330, 0, 0.08]],
  perfect: [[659, 0, 0.08], [988, 0.07, 0.2]],
  catch: [[880, 0, 0.07]],
  lose: [[330, 0, 0.16], [220, 0.15, 0.32]],
  flap: [[600, 0, 0.05]],
  point: [[740, 0, 0.09]],
};

/** A short, quiet sine blip. Silent if the browser has no audio. */
export function playSfx(kind: Sfx): void {
  try {
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    context ??= new Ctor();
    const audio = context;
    if (audio.state === "suspended") void audio.resume();
    const now = audio.currentTime;
    for (const [frequency, offset, length] of SOUNDS[kind]) {
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = "sine";
      osc.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.05, now + offset + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + length);
      osc.connect(gain).connect(audio.destination);
      osc.start(now + offset);
      osc.stop(now + offset + length + 0.02);
    }
  } catch {
    // No sound is fine.
  }
}
