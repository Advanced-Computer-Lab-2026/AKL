import * as React from "react";
import type { BufferGeometry } from "three";

import { centroid } from "../campusData";
import { extrudeFootprint } from "../geometry";
import type { MapColors } from "../hooks/useMapColors";
import { pinPosition } from "../labels";
import type { RoomLocation } from "../types";

interface TargetHighlightProps {
  location: RoomLocation;
  colors: MapColors;
  floorHeight: number;
}

/** Grows a block about its footprint's centre, so it shows around the plain building under it. */
function widen(
  geometry: BufferGeometry,
  location: RoomLocation,
  factor: number,
) {
  const [cx, cy] = centroid(location.building.outer);
  geometry.translate(-cx, 0, cy);
  geometry.scale(factor, 1, factor);
  geometry.translate(cx, 0, -cy);
  return geometry;
}

/** The whole building, a hair larger than the plain one in the same place. */
function targetBody(location: RoomLocation) {
  const { building } = location;
  const body = extrudeFootprint(
    building.outer,
    building.holes,
    building.height + 0.1,
  );
  return widen(body, location, 1.01);
}

/** A band around one floor, wider than the building so it shows. */
function floorBand(location: RoomLocation, floorHeight: number) {
  const { building, floor } = location;
  if (floor === null) return null;
  const level = Math.min(floor, Math.max(building.levels - 1, 0));
  const band = extrudeFootprint(
    building.outer,
    building.holes,
    floorHeight * 0.8,
    level * floorHeight + floorHeight * 0.1,
  );
  return widen(band, location, 1.05);
}

/**
 * The room being looked for: its building turns dark, its floor gets a tan
 * band, and a tan jeem diamond floats above it (MapLabels names it).
 */
export function TargetHighlight({
  location,
  colors,
  floorHeight,
}: TargetHighlightProps) {
  const body = React.useMemo(() => targetBody(location), [location]);
  const band = React.useMemo(
    () => floorBand(location, floorHeight),
    [location, floorHeight],
  );

  React.useEffect(
    () => () => {
      body.dispose();
      band?.dispose();
    },
    [body, band],
  );

  const pinAt = pinPosition(location);

  return (
    <group>
      <mesh geometry={body}>
        <meshLambertMaterial color={colors.target} />
      </mesh>
      {band && (
        <mesh geometry={band}>
          <meshLambertMaterial color={colors.targetFloor} />
        </mesh>
      )}
      <mesh position={pinAt} scale={[3, 5, 3]}>
        <octahedronGeometry args={[1, 0]} />
        <meshLambertMaterial color={colors.targetFloor} />
      </mesh>
    </group>
  );
}
