import { CAMPUS, buildingLabel, centroid } from "./campusData";
import { toScene } from "./geometry";
import type { RoomLocation } from "./types";

/** A label's anchor: a point in the scene that a DOM label follows. */
export interface LabelAnchor {
  id: string;
  position: [number, number, number];
}

/** The id of the room's own label, beside the building labels. */
export const TARGET_LABEL_ID = "target";

/** The short names over the teaching buildings ("C7", "B4", "H3"). */
export const BUILDING_LABELS = CAMPUS.buildings.flatMap((building) => {
  const label = buildingLabel(building);
  return label
    ? [
        {
          id: building.id,
          label,
          position: toScene(centroid(building.outer), building.height + 3),
        },
      ]
    : [];
});

/** Where the room's jeem diamond floats: over the room, above its roof. */
export function pinPosition(location: RoomLocation) {
  return toScene(location.point, location.building.height + 14);
}

/** Every label to place this frame: the buildings, then the room's own. */
export function labelAnchors(location: RoomLocation | null): LabelAnchor[] {
  if (!location) return BUILDING_LABELS;
  const [x, y, z] = pinPosition(location);
  return [
    ...BUILDING_LABELS.filter((b) => b.id !== location.building.id),
    { id: TARGET_LABEL_ID, position: [x, y + 6, z] },
  ];
}
