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
}

/** Where a room is: the building to light up, the floor and the spot for the pin. */
export interface RoomLocation {
  code: RoomCode;
  building: CampusBuilding;
  /** null for lecture halls, which are a whole room on the ground. */
  floor: number | null;
  point: Point;
  nearestGate: CampusGate | null;
}

export type RoomLookup =
  | { status: "empty" }
  | { status: "unreadable"; query: string }
  | { status: "unknown"; query: string; code: RoomCode }
  | { status: "found"; location: RoomLocation };
