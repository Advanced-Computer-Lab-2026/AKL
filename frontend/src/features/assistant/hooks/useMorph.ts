import * as React from "react";

/** Long enough to read as one shape changing, short enough not to wait on. */
const MORPH_MS = 420;
/** Fast start, long gentle landing (Material's "emphasized" curve). */
const MORPH_EASING = "cubic-bezier(0.2, 0, 0, 1)";

interface MorphFrame {
  width: number;
  height: number;
  radius: string;
}

function frameOf(el: HTMLElement): MorphFrame {
  const rect = el.getBoundingClientRect();
  return {
    width: rect.width,
    height: rect.height,
    radius: getComputedStyle(el).borderRadius,
  };
}

const toKeyframe = (f: MorphFrame) => ({
  width: `${f.width}px`,
  height: `${f.height}px`,
  borderRadius: f.radius,
});

/**
 * Morphs one box between its two layouts (the launcher pill and the open panel)
 * by animating its size and corner radius from where it was to where it lands.
 * Call `captureFrom()` right before the state change that relayouts the box;
 * reversing mid-way starts from wherever the box is at that moment.
 */
export function useMorph(
  ref: React.RefObject<HTMLElement | null>,
  layoutKey: unknown,
) {
  const from = React.useRef<MorphFrame | null>(null);
  const running = React.useRef<Animation | null>(null);

  function captureFrom() {
    const el = ref.current;
    if (!el) return;
    from.current = frameOf(el);
    running.current?.cancel();
  }

  React.useLayoutEffect(() => {
    const el = ref.current;
    const start = from.current;
    from.current = null;
    if (
      !el ||
      !start ||
      typeof el.animate !== "function" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    running.current = el.animate([toKeyframe(start), toKeyframe(frameOf(el))], {
      duration: MORPH_MS,
      easing: MORPH_EASING,
    });
  }, [ref, layoutKey]);

  return captureFrom;
}
