import { CameraControls } from "@react-three/drei";
import * as React from "react";

import { toScene } from "../geometry";
import type { RoomLocation } from "../types";

/** Looking at the whole campus from the south-east. */
export const OVERVIEW_POSITION: [number, number, number] = [260, 420, 560];

interface CameraRigProps {
  location: RoomLocation | null;
}

/** Orbit, pan and zoom; flies to the room whenever it changes. */
export function CameraRig({ location }: CameraRigProps) {
  const controls =
    React.useRef<React.ComponentRef<typeof CameraControls>>(null);

  React.useEffect(() => {
    const current = controls.current;
    if (!current) return;
    const animate = !window.matchMedia("(prefers-reduced-motion: reduce)")
      .matches;
    if (!location) {
      void current.setLookAt(...OVERVIEW_POSITION, 0, 0, 0, animate);
      return;
    }
    const [x, , z] = toScene(location.point);
    const height = location.building.height;
    void current.setLookAt(
      x + 80,
      height + 120,
      z + 150,
      x,
      height / 2,
      z,
      animate,
    );
  }, [location]);

  return (
    <CameraControls
      ref={controls}
      makeDefault
      minDistance={40}
      maxDistance={1400}
      maxPolarAngle={Math.PI * 0.46}
      smoothTime={0.6}
    />
  );
}
