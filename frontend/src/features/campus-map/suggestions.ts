import {
  floorLabel,
  LAST_MAPPED_ROOM,
  parseRoomCode,
  roomOnFloor,
} from "@/lib/campusRooms";

import {
  buildingLabel,
  buildingName,
  floorCount,
  placeDetail,
} from "./campusData";
import type { CampusData } from "./types";

/** One line in the search's suggestion list. */
export interface Suggestion {
  id: string;
  /** What goes in the box and is looked up when picked ("H12", "C7", "Gym"). */
  query: string;
  label: string;
  /** A short hint beside it ("Lecture hall in C4"). */
  detail: string;
  /** Lower-case words the typing is matched against. */
  keywords: string[];
}

const MAX_SUGGESTIONS = 8;

const squash = (text: string) => text.toLowerCase().replace(/\s+/g, "");

/** Everything the map can find by name: buildings, lecture halls and places. */
export function suggestionIndex(data: CampusData): Suggestion[] {
  const byId = new Map(data.buildings.map((b) => [b.id, b]));
  const buildings = data.buildings.flatMap((b) => {
    const label = buildingLabel(b);
    // H3, H4 and H5 are halls in their own buildings: listed as halls below.
    if (!label || label.startsWith("H")) return [];
    return [
      {
        id: `building-${b.id}`,
        query: label,
        label,
        detail: `Building · ${floorCount(b.levels)}`,
        keywords: [label.toLowerCase(), `building ${label.toLowerCase()}`],
      },
    ];
  });
  const halls = data.halls.map((hall) => {
    const building = hall.building ? byId.get(hall.building) : undefined;
    return {
      id: `hall-${hall.ref}`,
      query: hall.ref,
      label: hall.ref,
      detail: building
        ? `Lecture hall in ${buildingName(building)}`
        : "Lecture hall",
      keywords: [hall.ref.toLowerCase(), `hall ${hall.ref.slice(1)}`],
    };
  });
  const places = data.places.map((place) => {
    const building = byId.get(place.building);
    return {
      id: `place-${place.id}`,
      query: place.name,
      label: place.name,
      detail: building
        ? placeDetail(place.name, building, place.floor ?? null)
        : "",
      keywords: [place.name.toLowerCase(), ...place.keywords],
    };
  });
  return [...places, ...buildings, ...halls];
}

/** The room code itself, when what's typed already is one in a known building. */
function roomCodeSuggestion(data: CampusData, typed: string) {
  const code = parseRoomCode(typed);
  if (code?.kind !== "room") return [];
  const building = data.buildings.find(
    (b) => buildingLabel(b) === code.building,
  );
  if (!building) return [];
  return [
    {
      id: `room-${code.code}`,
      query: code.code,
      label: code.code,
      detail:
        `${buildingName(building)} · ${floorLabel(code.floor)}` +
        (roomOnFloor(code.room) > LAST_MAPPED_ROOM
          ? " · likely around here"
          : ""),
      keywords: [],
    },
  ];
}

/**
 * Suggestions for what's typed so far: names that start with it first, then
 * names that contain it ("office" finds "Financial office").
 */
export function suggest(
  data: CampusData,
  index: Suggestion[],
  typed: string,
): Suggestion[] {
  const query = squash(typed);
  if (!query) return [];
  const starts: Suggestion[] = [];
  const contains: Suggestion[] = [];
  for (const item of index) {
    const words = item.keywords.map(squash);
    if (words.some((w) => w.startsWith(query))) starts.push(item);
    else if (words.some((w) => w.includes(query))) contains.push(item);
  }
  return [...roomCodeSuggestion(data, typed), ...starts, ...contains].slice(
    0,
    MAX_SUGGESTIONS,
  );
}
