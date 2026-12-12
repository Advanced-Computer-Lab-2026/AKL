import {
  floorLabel,
  LAST_MAPPED_ROOM,
  parseRoomCode,
  roomOnFloor,
} from "@/lib/campusRooms";

import campusJson from "./campus.json";
import type {
  CampusBuilding,
  CampusData,
  CampusPlace,
  Point,
  RoomLocation,
  RoomLookup,
} from "./types";

/** The campus, from OpenStreetMap. Regenerate with `node scripts/build-campus-map.mjs`. */
export const CAMPUS = campusJson as unknown as CampusData;

const SHORT_NAME = /^(?:Building )?([A-Z]\d?|H\d{1,2})$/;

/** The short name shown over a building on the map ("C7", "A", "H4"), if it has one. */
export function buildingLabel(building: CampusBuilding) {
  return SHORT_NAME.exec(building.name ?? "")?.[1] ?? null;
}

/** A building's name as people say it: "C7", "A", or its full name. */
export function buildingName(building: CampusBuilding) {
  return buildingLabel(building) ?? building.name ?? "a building";
}

export function centroid(ring: Point[]): Point {
  const x = ring.reduce((sum, p) => sum + p[0], 0) / ring.length;
  const y = ring.reduce((sum, p) => sum + p[1], 0) / ring.length;
  return [x, y];
}

function findBuilding(data: CampusData, short: string) {
  const wanted = short.trim().toUpperCase();
  return data.buildings.find((b) => buildingLabel(b) === wanted) ?? null;
}

export function findPlace(data: CampusData, query: string) {
  const wanted = query.trim().toLowerCase();
  return (
    data.places.find(
      (place) =>
        place.name.toLowerCase() === wanted || place.keywords.includes(wanted),
    ) ?? null
  );
}

/** The closest gate that opens; locked gates (Gate 2) are never offered. */
function nearestGate(data: CampusData, [x, y]: Point) {
  let best = null;
  let bestDistance = Infinity;
  for (const gate of data.gates) {
    if (gate.closed) continue;
    const distance = Math.hypot(gate.x - x, gate.y - y);
    if (distance < bestDistance) {
      best = gate;
      bestDistance = distance;
    }
  }
  return best;
}

function found(
  data: CampusData,
  location: Omit<RoomLocation, "nearestGate" | "approximate">,
  approximate = false,
): RoomLookup {
  return {
    status: "found",
    location: {
      ...location,
      approximate,
      nearestGate: nearestGate(data, location.point),
    },
  };
}

function placeLocation(data: CampusData, place: CampusPlace): RoomLookup {
  const building = data.buildings.find((b) => b.id === place.building);
  if (!building) return { status: "unreadable", query: place.name };
  return found(data, {
    kind: "place",
    title: place.name,
    building,
    floor: place.floor ?? null,
    point: [place.x, place.y],
  });
}

/**
 * Finds what the user typed or a schedule linked: a room code ("C7.301"), a
 * lecture hall ("H12"), a building ("C7") or a named place ("Gym").
 */
export function lookUpRoom(data: CampusData, query: string): RoomLookup {
  const trimmed = query.trim();
  if (!trimmed) return { status: "empty" };
  const code = parseRoomCode(trimmed);

  if (code?.kind === "hall") {
    const hall = data.halls.find((h) => h.ref === code.hall);
    const building = hall?.building
      ? data.buildings.find((b) => b.id === hall.building)
      : undefined;
    if (!hall || !building) return { status: "unknown", query: trimmed, code };
    return found(data, {
      kind: "hall",
      title: code.code,
      building,
      floor: null,
      point: [hall.x, hall.y],
    });
  }

  if (code?.kind === "room") {
    const building = findBuilding(data, code.building);
    if (!building) return { status: "unknown", query: trimmed, code };
    return found(
      data,
      {
        kind: "room",
        title: code.code,
        building,
        floor: code.floor,
        point: centroid(building.outer),
      },
      roomOnFloor(code.room) > LAST_MAPPED_ROOM,
    );
  }

  const building = findBuilding(data, trimmed);
  if (building) {
    return found(data, {
      kind: "building",
      title: buildingName(building),
      building,
      floor: null,
      point: centroid(building.outer),
    });
  }

  const place = findPlace(data, trimmed);
  if (place) return placeLocation(data, place);

  return { status: "unreadable", query: trimmed };
}

/** "1 floor", "3 floors". */
export function floorCount(levels: number) {
  return levels === 1 ? "1 floor" : `${levels} floors`;
}

/**
 * Where a place is, in a few words: "C4 · Ground floor", "In N", or
 * "Building · 1 floor" for a place that is a building of its own.
 */
export function placeDetail(
  name: string,
  building: CampusBuilding,
  floor: number | null,
) {
  const where = buildingName(building);
  if (where === name) return `Building · ${floorCount(building.levels)}`;
  return floor === null ? `In ${where}` : `${where} · ${floorLabel(floor)}`;
}

/** One line under a found location's name: "C7 · 3rd floor", "Lecture hall · C4". */
export function describeLocation(location: RoomLocation) {
  const building = buildingName(location.building);
  switch (location.kind) {
    case "room":
      return `${building} · ${floorLabel(location.floor ?? 0)}`;
    case "hall":
      return `Lecture hall · ${building}`;
    case "building":
      return `Building · ${floorCount(location.building.levels)}`;
    case "place":
      return placeDetail(location.title, location.building, location.floor);
  }
}
