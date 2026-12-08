import { parseRoomCode } from "@/lib/campusRooms";

import campusJson from "./campus.json";
import type { CampusBuilding, CampusData, Point, RoomLookup } from "./types";

/** The campus, from OpenStreetMap. Regenerate with `node scripts/build-campus-map.mjs`. */
export const CAMPUS = campusJson as unknown as CampusData;

const SHORT_NAME = /^(?:Building )?([A-Z]\d?|H\d{1,2})$/;

/** The short name shown over a building on the map ("C7", "A", "H4"), if it has one. */
export function buildingLabel(building: CampusBuilding) {
  return SHORT_NAME.exec(building.name ?? "")?.[1] ?? null;
}

export function centroid(ring: Point[]): Point {
  const x = ring.reduce((sum, p) => sum + p[0], 0) / ring.length;
  const y = ring.reduce((sum, p) => sum + p[1], 0) / ring.length;
  return [x, y];
}

function findBuilding(data: CampusData, short: string) {
  return data.buildings.find((b) => buildingLabel(b) === short) ?? null;
}

function nearestGate(data: CampusData, [x, y]: Point) {
  let best = null;
  let bestDistance = Infinity;
  for (const gate of data.gates) {
    const distance = Math.hypot(gate.x - x, gate.y - y);
    if (distance < bestDistance) {
      best = gate;
      bestDistance = distance;
    }
  }
  return best;
}

/** Finds a room typed by the user or linked from a schedule. */
export function lookUpRoom(data: CampusData, query: string): RoomLookup {
  const trimmed = query.trim();
  if (!trimmed) return { status: "empty" };
  const code = parseRoomCode(trimmed);
  if (!code) return { status: "unreadable", query: trimmed };

  if (code.kind === "hall") {
    const hall = data.halls.find((h) => h.ref === code.hall);
    const building = hall?.building
      ? (data.buildings.find((b) => b.id === hall.building) ?? null)
      : null;
    if (!hall || !building) return { status: "unknown", query: trimmed, code };
    const point: Point = [hall.x, hall.y];
    return {
      status: "found",
      location: {
        code,
        building,
        floor: null,
        point,
        nearestGate: nearestGate(data, point),
      },
    };
  }

  const building = findBuilding(data, code.building);
  if (!building) return { status: "unknown", query: trimmed, code };
  const point = centroid(building.outer);
  return {
    status: "found",
    location: {
      code,
      building,
      floor: code.floor,
      point,
      nearestGate: nearestGate(data, point),
    },
  };
}
