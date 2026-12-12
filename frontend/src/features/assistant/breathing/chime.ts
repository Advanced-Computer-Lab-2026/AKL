let context: AudioContext | null = null;

/** A soft two-note bell: rising for breathing in, falling for breathing out. */
export function chime(kind: "in" | "out"): void {
  try {
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    context ??= new Ctor();
    if (context.state === "suspended") void context.resume();

    const notes = kind === "in" ? [523.25, 783.99] : [659.25, 440];
    const start = context.currentTime;
    notes.forEach((frequency, i) => {
      const osc = context!.createOscillator();
      const gain = context!.createGain();
      const at = start + i * 0.22;
      osc.type = "sine";
      osc.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(0.07, at + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 1.6);
      osc.connect(gain).connect(context!.destination);
      osc.start(at);
      osc.stop(at + 1.7);
    });
  } catch {
    // No sound is fine: the words and the orb still guide the breath.
  }
}
