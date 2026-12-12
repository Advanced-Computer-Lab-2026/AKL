/** The 3D campus map, for students; open it on a room with campusMapPath(room). */
export const CAMPUS_MAP_PATH = "/student/campus-map";

/**
 * A room code as GUC writes it:
 * - "H12" is lecture hall 12.
 * - "C7.301" is room 301 in building C7, on floor 3.
 * - "C7.02" is room 02 in building C7, on the ground floor.
 * The number after the dot starts with its floor, 0 to 3: on the ground floor
 * it is two digits ("02"), on floors 1 to 3 three digits ("301"). A building's
 * number is at most 7 (B7, C7, D7). Halls go up to H20.
 */
export type RoomCode =
  | { kind: "hall"; code: string; hall: string }
  | {
      kind: "room";
      code: string;
      building: string;
      floor: number;
      room: string;
    };

const HALL = /^H\s*(\d{1,2})$/;
const ROOM = /^([A-Z][1-7]?)\s*[.\s-]\s*(0\d|[1-3]\d{2})$/;
/** A building code and the dot after it: "C7." or "c7 ". */
const PREFIX = String.raw`[A-Za-z]\d?\s*[.\s-]\s*`;
/** A room number typed past its length: "C7.3011", "C7.021". */
const ROOM_TOO_LONG = new RegExp(String.raw`^(${PREFIX}(?:0\d|[1-3]\d{2}))\d+$`);
/** A room number starting with a floor past 3: "C7.4", "C7.401". */
const FLOOR_TOO_HIGH = new RegExp(String.raw`^(${PREFIX})[4-9]\d*$`);
/** A building numbered past 7 (or 0): "C8", "D9.101". Halls (H12) are left alone. */
const BUILDING_TOO_HIGH = /^([A-GI-Za-gi-z])[089](?=$|[\s.\-\d])/;

/** Rooms numbered past this on their floor (C7.326) may not be where the map puts them. */
export const LAST_MAPPED_ROOM = 25;

/**
 * Drops what a room code can't have, as it's typed: digits past the room
 * number's length ("C7.3011" → "C7.301", "C7.021" → "C7.02"), a floor past 3
 * ("C7.4" → "C7.") and a building number past 7 ("C8" → "C"). Leaves other
 * text alone.
 */
export function capRoomCode(text: string) {
  return text
    .replace(ROOM_TOO_LONG, "$1")
    .replace(FLOOR_TOO_HIGH, "$1")
    .replace(BUILDING_TOO_HIGH, "$1");
}

/** The room's number on its floor: 26 for "C7.326" or "C7.26". */
export function roomOnFloor(room: string) {
  return Number(room) % 100;
}

/** Reads a room code, or returns null for rooms named in words ("Physics Lab 1"). */
export function parseRoomCode(raw: string): RoomCode | null {
  const text = raw.trim().toUpperCase();
  const hall = HALL.exec(text);
  if (hall) {
    const code = `H${Number(hall[1])}`;
    return { kind: "hall", code, hall: code };
  }
  const room = ROOM.exec(text);
  if (room) {
    const [, building, number] = room;
    return {
      kind: "room",
      code: `${building}.${number}`,
      building,
      floor: Number(number[0]),
      room: number,
    };
  }
  return null;
}

/** Link to the campus map, focused on one room. */
export function campusMapPath(room: string) {
  return `${CAMPUS_MAP_PATH}?room=${encodeURIComponent(room.trim())}`;
}

/** "Ground floor", "1st floor", "2nd floor", … */
export function floorLabel(floor: number) {
  if (floor === 0) return "Ground floor";
  const lastTwo = floor % 100;
  const suffix =
    lastTwo >= 11 && lastTwo <= 13
      ? "th"
      : (({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[
          floor % 10
        ] ?? "th");
  return `${floor}${suffix} floor`;
}
