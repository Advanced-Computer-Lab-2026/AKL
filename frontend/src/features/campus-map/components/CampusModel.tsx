import * as React from "react";
import { EdgesGeometry } from "three";

import { CAMPUS } from "../campusData";
import {
  campusPad,
  mergedBuildings,
  mergedGround,
  pathLines,
} from "../geometry";
import type { MapColors } from "../hooks/useMapColors";

interface CampusModelProps {
  colors: MapColors;
}

/** Built once: the campus never changes while the page is open. */
function buildCampusGeometry() {
  const groundOf = (kind: "green" | "pitch" | "paved") =>
    mergedGround(
      CAMPUS.ground.filter((area) => area.kind === kind),
      0,
    );
  const buildings = mergedBuildings(CAMPUS.buildings);
  return {
    pad: campusPad(CAMPUS.campus),
    paved: groundOf("paved"),
    green: groundOf("green"),
    pitch: groundOf("pitch"),
    paths: pathLines(CAMPUS.paths, 0),
    buildings,
    edges: new EdgesGeometry(buildings, 25),
  };
}

/**
 * The campus as a paper model: a flat pad with lawns, pitches and paths drawn
 * on it, and every building as a light block with dark edges.
 * The flat layers all sit at ground level and are drawn in order without
 * writing depth, so they never flicker against each other.
 */
export function CampusModel({ colors }: CampusModelProps) {
  const geometry = React.useMemo(() => buildCampusGeometry(), []);

  React.useEffect(
    () => () => {
      for (const part of Object.values(geometry)) part.dispose();
    },
    [geometry],
  );

  const flatLayers = [
    { key: "pad", geometry: geometry.pad, color: colors.ground },
    { key: "paved", geometry: geometry.paved, color: colors.paved },
    { key: "green", geometry: geometry.green, color: colors.green },
    { key: "pitch", geometry: geometry.pitch, color: colors.pitch },
  ];

  return (
    <group>
      {flatLayers.map((layer, index) => (
        <mesh
          key={layer.key}
          geometry={layer.geometry}
          renderOrder={index - 10}
        >
          <meshBasicMaterial color={layer.color} depthWrite={false} />
        </mesh>
      ))}
      <lineSegments geometry={geometry.paths} renderOrder={-5}>
        <lineBasicMaterial color={colors.path} depthWrite={false} />
      </lineSegments>
      <mesh geometry={geometry.buildings}>
        <meshLambertMaterial color={colors.building} />
      </mesh>
      <lineSegments geometry={geometry.edges}>
        <lineBasicMaterial color={colors.edge} />
      </lineSegments>
    </group>
  );
}
