import { CAMPUS, buildingLabel, centroid } from "./campusData";
import { toScene } from "./geometry";
import type { CampusPlace, RoomLocation } from "./types";

/** A label's anchor: a point in the scene that a DOM label follows. */
export interface LabelAnchor {
  id: string;
  position: [number, number, number];
  /** Hidden while the camera is farther than this many metres away. */
  maxDistance?: number;
}

/** A name drawn over the map. */
export type MapLabel = LabelAnchor &
  (
    | { kind: "building"; text: string; buildingId: string }
    | { kind: "gate"; text: string; closed: boolean }
    | {
        kind: "place";
        text: string;
        placeKind: CampusPlace["kind"];
        buildingId: string;
        /** 0 for a building's first place, 1 for its second, …: stacked upwards. */
        stack: number;
      }
  );

/** The id of the found room's own label. */
export const TARGET_LABEL_ID = "target";

const byId = new Map(CAMPUS.buildings.map((b) => [b.id, b]));

/** Short names over the teaching buildings ("C7", "B4", "H3"). */
const BUILDING_LABELS: MapLabel[] = CAMPUS.buildings.flatMap((building) => {
  const label = buildingLabel(building);
  if (!label) return [];
  return [
    {
      id: `building-${building.id}`,
      kind: "building" as const,
      text: label,
      buildingId: building.id,
      position: toScene(centroid(building.outer), building.height + 3),
    },
  ];
});

/** Every gate at ground level, the locked ones too. */
const GATE_LABELS: MapLabel[] = CAMPUS.gates.map((gate) => ({
  id: `gate-${gate.ref}`,
  kind: "gate",
  text: `Gate ${gate.ref}`,
  closed: gate.closed,
  position: toScene([gate.x, gate.y], 2),
}));

/**
 * How close the camera must be to see a prayer room's label. There are two
 * small rooms, so they stay hidden from afar unless searched for.
 */
export const PRAYER_LABEL_DISTANCE = 150;

/**
 * Named places (the gym), floating a little above their building's name.
 * Places in one building share the first one's spot and stack upwards, so
 * their labels never overlap from any angle.
 */
const PLACE_LABELS: MapLabel[] = CAMPUS.places.map((place, index) => {
  const sameBuilding = CAMPUS.places
    .slice(0, index)
    .filter((p) => p.building === place.building);
  const spot = sameBuilding[0] ?? place;
  return {
    id: `place-${place.id}`,
    kind: "place",
    text: place.name,
    placeKind: place.kind,
    buildingId: place.building,
    stack: sameBuilding.length,
    position: toScene(
      [spot.x, spot.y],
      (byId.get(place.building)?.height ?? 0) + 10,
    ),
    ...(place.kind === "prayer" && { maxDistance: PRAYER_LABEL_DISTANCE }),
  };
});

export const MAP_LABELS = [...GATE_LABELS, ...BUILDING_LABELS, ...PLACE_LABELS];

/** Whether a label would sit under the found room's own card, which says the same. */
export function isCoveredBy(label: MapLabel, location: RoomLocation | null) {
  if (!location) return false;
  if (label.kind === "building")
    return label.buildingId === location.building.id;
  if (label.kind === "place")
    return location.kind === "place" && label.text === location.title;
  return false;
}

/** Where the room's jeem diamond floats: over the room, above its roof. */
export function pinPosition(location: RoomLocation) {
  return toScene(location.point, location.building.height + 14);
}

/** Every label to place this frame: the map's names, then the room's own. */
export function labelAnchors(location: RoomLocation | null): LabelAnchor[] {
  const shown = MAP_LABELS.filter((label) => !isCoveredBy(label, location));
  if (!location) return shown;
  const [x, y, z] = pinPosition(location);
  return [...shown, { id: TARGET_LABEL_ID, position: [x, y + 6, z] }];
}
