import type { RoomCode } from "@/lib/campusRooms";

/** Metres from the campus centre: x east, y north. */
export type Point = [number, number];

export interface CampusBuilding {
  /** The building's name (e.g. "C7"), or "osm-<id>" for unnamed sheds. */
  id: string;
  name: string | null;
  levels: number;
  height: number;
  roof?: boolean;
  outer: Point[];
  holes?: Point[][];
}

export interface CampusGroundArea {
  kind: "green" | "pitch" | "paved";
  outer: Point[];
  holes?: Point[][];
}

export interface CampusPath {
  kind: "road" | "foot";
  points: Point[];
}

export interface CampusHall {
  ref: string;
  x: number;
  y: number;
  /** The building the hall is in. */
  building: string | null;
}

export interface CampusGate {
  ref: string;
  name: string;
  x: number;
  y: number;
  /** Always locked (Gate 2): drawn on the map, never offered as the closest gate. */
  closed: boolean;
}

/** A place students look for by name, such as the gym, inside a building. */
export interface CampusPlace {
  id: string;
  kind: "gym" | "prayer" | "office";
  name: string;
  /** What the search matches, lower case ("gym", "fitness"). */
  keywords: string[];
  /** The floor it's on, when OSM says (0 is the ground floor). */
  floor?: number;
  x: number;
  y: number;
  building: string;
}

/** campus.json, built by scripts/build-campus-map.mjs. */
export interface CampusData {
  source: string;
  origin: { lat: number; lon: number };
  floorHeight: number;
  campus: Point[];
  buildings: CampusBuilding[];
  ground: CampusGroundArea[];
  paths: CampusPath[];
  halls: CampusHall[];
  gates: CampusGate[];
  places: CampusPlace[];
}

/** Where something is: the building to light up, the floor and the spot for the pin. */
export interface RoomLocation {
  /** A room code, a lecture hall, a whole building or a named place. */
  kind: "room" | "hall" | "building" | "place";
  /** What was found, as shown: "C7.301", "H12", "C7" or "Gym". */
  title: string;
  building: CampusBuilding;
  /** The floor, for room codes only. */
  floor: number | null;
  point: Point;
  /** True for rooms numbered past 25 on their floor: the pin is only a best guess. */
  approximate: boolean;
  nearestGate: CampusGate | null;
}

export type RoomLookup =
  | { status: "empty" }
  | { status: "unreadable"; query: string }
  | { status: "unknown"; query: string; code: RoomCode }
  | { status: "found"; location: RoomLocation };
