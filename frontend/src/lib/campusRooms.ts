/** The 3D campus map, for students; open it on a room with campusMapPath(room). */
export const CAMPUS_MAP_PATH = "/student/campus-map";

/**
 * A room code as GUC writes it:
 * - "H12" is lecture hall 12.
 * - "C7.301" is room 301 in building C7, on floor 3.
 * - "C7.02" is room 02 in building C7, on the ground floor (two digits = ground floor).
 * The number after the dot is at most three digits.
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
const ROOM = /^([A-Z]\d?)\s*[.\s-]\s*(\d{2,3})$/;
/** A room code typed past three digits after the dot: "C7.3011". */
const ROOM_TOO_LONG = /^([A-Za-z]\d?\s*[.\s-]\s*\d{3})\d+$/;

/** Rooms numbered past this on their floor (C7.326) may not be where the map puts them. */
export const LAST_MAPPED_ROOM = 25;

/** Drops digits typed past the third after the dot ("C7.3011" → "C7.301"); leaves other text alone. */
export function capRoomCode(text: string) {
  return text.replace(ROOM_TOO_LONG, "$1");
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
      floor: number.length >= 3 ? Math.floor(Number(number) / 100) : 0,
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
