import { Canvas } from "@react-three/fiber";
import * as React from "react";

import { CAMPUS } from "../campusData";
import { useMapColors } from "../hooks/useMapColors";
import { labelAnchors } from "../labels";
import type { RoomLocation } from "../types";
import { CameraRig, OVERVIEW_POSITION } from "./CameraRig";
import { CampusModel } from "./CampusModel";
import { CampusPeople } from "./CampusPeople";
import { LabelProjector } from "./LabelProjector";
import { MapLabels } from "./MapLabels";
import { TargetHighlight } from "./TargetHighlight";

interface CampusSceneProps {
  location: RoomLocation | null;
}

/** The 3D campus, coloured by the current palette, with its labels laid over it. */
export function CampusScene({ location }: CampusSceneProps) {
  const colors = useMapColors();
  const labelElements = React.useRef(new Map<string, HTMLElement>());

  return (
    <div className="relative size-full">
      <Canvas
        flat
        dpr={[1, 2]}
        camera={{ position: OVERVIEW_POSITION, fov: 40, near: 5, far: 6000 }}
        fallback={
          <p className="p-6 text-muted-foreground">
            Your browser can't show the 3D map. The room details are still on
            this page.
          </p>
        }
      >
        <color attach="background" args={[colors.background]} />
        {/* three.js lights are physical (÷π): these keep roofs at their token
          colour, sunlit walls a little darker and shaded walls darker still. */}
        <ambientLight intensity={0.75 * Math.PI} />
        <directionalLight
          position={[-300, 600, 250]}
          intensity={0.3 * Math.PI}
        />
        <CampusModel colors={colors} />
        <CampusPeople fill={colors.people} outline={colors.peopleOutline} />
        <LabelProjector
          anchors={labelAnchors(location)}
          elements={labelElements}
        />
        {location && (
          <TargetHighlight
            location={location}
            colors={colors}
            floorHeight={CAMPUS.floorHeight}
          />
        )}
        <CameraRig location={location} />
      </Canvas>
      <MapLabels location={location} elements={labelElements} />
    </div>
  );
}
