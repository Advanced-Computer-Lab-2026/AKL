import { describe, expect, it } from "vitest";

import { CAMPUS } from "@/features/campus-map/campusData";
import {
  createCrowd,
  HOTSPOTS,
  isOpenGround,
} from "@/features/campus-map/people";
import type { Point } from "@/features/campus-map/types";

const everyone = (positions: Float32Array) =>
  Array.from({ length: positions.length / 2 }, (_, i): Point => [
    positions[i * 2],
    positions[i * 2 + 1],
  ]);

describe("campus crowd", () => {
  it("puts people on campus, not inside buildings, and keeps them there", () => {
    const crowd = createCrowd(CAMPUS);
    expect(crowd.count).toBeGreaterThan(150);
    for (let tick = 0; tick < 200; tick++) crowd.step(0.1);
    const people = everyone(crowd.positions);
    const indoors = people.filter((p) => !isOpenGround(CAMPUS, p));
    // Roamers walk a little to the side of a path, so a few may brush a wall.
    expect(indoors.length / people.length).toBeLessThan(0.05);
  });

  it("is busiest at the hotspots", () => {
    const crowd = createCrowd(CAMPUS);
    for (let tick = 0; tick < 300; tick++) crowd.step(0.1);
    const people = everyone(crowd.positions);
    const near = (spot: (typeof HOTSPOTS)[number]) =>
      people.filter(
        ([x, y]) =>
          Math.hypot(x - spot.center[0], y - spot.center[1]) <= spot.radius,
      ).length;
    const campusArea = 768 * 707;
    const average = people.length / campusArea;
    for (const spot of HOTSPOTS) {
      const density = near(spot) / (Math.PI * spot.radius ** 2);
      expect(density, spot.id).toBeGreaterThan(average * 5);
    }
  });
});
