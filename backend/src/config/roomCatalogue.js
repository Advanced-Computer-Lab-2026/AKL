/**
 * @file roomCatalogue.js
 * @description Fixed facts for room reservations: the room types and their capacity, the five
 * class periods, the days a room can be reserved, and which room names belong to which type.
 * Nothing here is editable by a coordinator.
 */

const { RoomType } = require("../models/enums");

/** Capacity is seats (one per student) or stations (one per team, e.g. an oscilloscope). */
const ROOM_TYPES = Object.freeze({
  [RoomType.LECTURE_ROOM]: { label: "Lecture room", capacity: 100 },
  [RoomType.COMPUTER_LAB]: { label: "Computer lab", capacity: 20 },
  [RoomType.ELECTRONICS_LAB]: { label: "Electronics lab", capacity: 8 },
  [RoomType.CIRCUITS_LAB]: { label: "Circuits lab", capacity: 8 },
  [RoomType.CHEMISTRY_LAB]: { label: "Chemistry lab", capacity: 8 },
  [RoomType.PHYSICS_LAB]: { label: "Physics lab", capacity: 8 },
});

/**
 * The five regular class periods, then period 6: after hours, 17:30 to 20:00, when no class runs.
 * A few slots start at 08:00, so a slot is matched by overlap.
 */
const PERIODS = Object.freeze([
  { period: 1, start: "08:15", end: "09:45" },
  { period: 2, start: "10:00", end: "11:30" },
  { period: 3, start: "11:45", end: "13:15" },
  { period: 4, start: "13:45", end: "15:15" },
  { period: 5, start: "15:45", end: "17:15" },
  { period: 6, start: "17:30", end: "20:00" },
]);

/** The days classes run, in week order (the week starts on Saturday). */
const RESERVABLE_DAYS = Object.freeze([
  "SATURDAY",
  "SUNDAY",
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
]);

/** At most this many pending or approved requests per student per week. */
const WEEKLY_REQUEST_LIMIT = 3;

/** The reason given to every pending request that loses its place when a room type fills up. */
const FULL_REASON =
  "No more available spaces: all rooms of this type are full for the selected period. Please choose another room type or time.";

/**
 * Rooms that don't exist in the class schedule yet (there is no circuits lab, and only one computer
 * lab). Each is open only on the days and periods listed, so it isn't free all week; a room used by
 * classes is open in every period. Hardcoded on purpose: the coordinator can't change these.
 */
const NEW_ROOMS = Object.freeze([
  {
    name: "Circuits Lab 1",
    type: RoomType.CIRCUITS_LAB,
    open: { SUNDAY: [2, 6], TUESDAY: [1, 4], THURSDAY: [1, 3] },
  },
  {
    name: "Circuits Lab 2",
    type: RoomType.CIRCUITS_LAB,
    open: { SATURDAY: [1, 3], MONDAY: [2, 6], WEDNESDAY: [1, 4] },
  },
  {
    name: "Computer Lab 1",
    type: RoomType.COMPUTER_LAB,
    open: { SATURDAY: [2, 6], SUNDAY: [1, 3], TUESDAY: [3, 5], WEDNESDAY: [1, 2] },
  },
  {
    name: "Computer Lab 2",
    type: RoomType.COMPUTER_LAB,
    open: { MONDAY: [1, 3], TUESDAY: [1, 2], THURSDAY: [2, 6] },
  },
]);

/** Existing rooms with a name that tells their type. Every other room name is not reservable. */
const NAMED_ROOMS = Object.freeze({
  "Electronics Lab": RoomType.ELECTRONICS_LAB,
  "Embedded Systems Lab": RoomType.ELECTRONICS_LAB,
  "Networks Lab": RoomType.COMPUTER_LAB,
  "Chemistry Lab": RoomType.CHEMISTRY_LAB,
  "Physics Lab 1": RoomType.PHYSICS_LAB,
  "Physics Lab 2": RoomType.PHYSICS_LAB,
});

const isLectureHallName = (name) => /^H\d+$/.test(name);

/**
 * The reservable type of a room name used in the schedule, or null when it isn't reservable:
 * halls (H1) are lecture rooms. Other rooms, demo and per-course placeholder names, and the
 * unnamed labs C7.02 and C7.03 are left out.
 *
 * @param {string} name
 * @returns {string | null}
 */
const roomTypeForName = (name) => {
  if (NAMED_ROOMS[name]) return NAMED_ROOMS[name];
  if (isLectureHallName(name)) return RoomType.LECTURE_ROOM;
  return null;
};

module.exports = {
  ROOM_TYPES,
  PERIODS,
  RESERVABLE_DAYS,
  WEEKLY_REQUEST_LIMIT,
  FULL_REASON,
  NEW_ROOMS,
  isLectureHallName,
  roomTypeForName,
};
