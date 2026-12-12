import { useFrame } from "@react-three/fiber";
import type * as React from "react";
import { Vector3 } from "three";

import type { LabelAnchor } from "../labels";

interface LabelProjectorProps {
  anchors: LabelAnchor[];
  /** The DOM labels by anchor id, filled in by MapLabels. */
  elements: React.RefObject<Map<string, HTMLElement>>;
}

const projected = new Vector3();
const anchorPoint = new Vector3();

/**
 * Moves the DOM labels over their anchors every frame. It writes styles
 * straight to the elements, so following the camera never re-renders React.
 */
export function LabelProjector({ anchors, elements }: LabelProjectorProps) {
  useFrame(({ camera, size }) => {
    for (const anchor of anchors) {
      const element = elements.current.get(anchor.id);
      if (!element) continue;
      const isNearEnough =
        anchor.maxDistance === undefined ||
        camera.position.distanceTo(anchorPoint.set(...anchor.position)) <=
          anchor.maxDistance;
      projected.set(...anchor.position).project(camera);
      const isInView =
        isNearEnough && projected.z < 1 && Math.abs(projected.x) <= 1.1;
      element.style.visibility = isInView ? "visible" : "hidden";
      if (!isInView) continue;
      const x = ((projected.x + 1) / 2) * size.width;
      const y = ((1 - projected.y) / 2) * size.height;
      element.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
    }
  });
  return null;
}
