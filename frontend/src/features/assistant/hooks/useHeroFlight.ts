import * as React from "react";

/** Same length and curve as the box morph, so No'ta and the box land together. */
const FLIGHT_MS = 420;
const FLIGHT_EASING = "cubic-bezier(0.2, 0, 0, 1)";
/** Opening: a little hop as he lands. */
const LAND_MS = 620;

/*
 * Where No'ta's body starts, as a point in each drawing, so the two line up:
 * the top centre of the body. In the launcher face (38px, viewBox 40) the body
 * is 26 units wide from y=10. In the panel (a 160x180 box, viewBox 300x296
 * fitted to the bottom) it is 150 units wide from y=96.
 */
const FACE_BODY = { x: 0.5, y: 10 / 40, width: 26 / 40 };
const BIG_SCALE = Math.min(160 / 300, 180 / 296);
const BIG_BODY = {
  x: 0.5,
  y: (180 - 296 * BIG_SCALE + (96 - 6) * BIG_SCALE) / 180,
  width: (150 * BIG_SCALE) / 160,
};

/** The transform that shrinks the big No'ta onto the little face in the pill. */
function shrinkOntoFace(face: DOMRect, hero: HTMLElement) {
  const box = hero.getBoundingClientRect();
  const scale = (face.width * FACE_BODY.width) / (box.width * BIG_BODY.width);
  const fromX = box.left + box.width * BIG_BODY.x;
  const fromY = box.top + box.height * BIG_BODY.y;
  const toX = face.left + face.width * FACE_BODY.x;
  const toY = face.top + face.height * FACE_BODY.y;
  hero.style.transformOrigin = `${box.width * BIG_BODY.x}px ${box.height * BIG_BODY.y}px`;
  return `translate(${toX - fromX}px, ${toY - fromY}px) scale(${scale})`;
}

/**
 * No'ta flies between the little face in the launcher and his spot in the
 * panel: out of the button and up into the panel with a hop when it opens,
 * and back down into the button when it closes.
 */
export function useHeroFlight(
  faceRef: React.RefObject<SVGSVGElement | null>,
  heroRef: React.RefObject<HTMLDivElement | null>,
  isOpen: boolean,
) {
  const isFirstRun = React.useRef(true);
  const running = React.useRef<Animation | null>(null);

  React.useLayoutEffect(() => {
    if (isFirstRun.current) {
      isFirstRun.current = false;
      return;
    }
    const face = faceRef.current;
    const hero = heroRef.current;
    running.current?.cancel();
    if (
      !face ||
      !hero ||
      typeof hero.animate !== "function" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    const onFace = shrinkOntoFace(face.getBoundingClientRect(), hero);
    running.current = isOpen
      ? hero.animate(
          [
            { transform: onFace },
            { transform: "translateY(-10px) scale(1.04, 0.97)", offset: 0.62 },
            { transform: "translateY(0) scale(0.98, 1.03)", offset: 0.82 },
            { transform: "none" },
          ],
          { duration: LAND_MS, easing: FLIGHT_EASING },
        )
      : hero.animate(
          [
            { transform: "none", opacity: 1 },
            { transform: onFace, opacity: 1, offset: 0.85 },
            { transform: onFace, opacity: 0 },
          ],
          { duration: FLIGHT_MS, easing: FLIGHT_EASING },
        );
  }, [faceRef, heroRef, isOpen]);
}
