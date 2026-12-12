import { formatShortDate } from "@/lib/dateTime";

import type {
  RoomDay,
  RoomRequestReason,
  RoomRequestStatus,
  RoomType,
  WeekRange,
} from "./api";

/** The room types in the order students pick them. */
export const ROOM_TYPES: readonly {
  value: RoomType;
  label: string;
  hint: string;
}[] = [
  { value: "LECTURE_ROOM", label: "Lecture room", hint: "Seats for a group" },
  { value: "COMPUTER_LAB", label: "Computer lab", hint: "A computer each" },
  {
    value: "ELECTRONICS_LAB",
    label: "Electronics lab",
    hint: "A bench for your team",
  },
  {
    value: "CIRCUITS_LAB",
    label: "Circuits lab",
    hint: "With oscilloscopes",
  },
  { value: "CHEMISTRY_LAB", label: "Chemistry lab", hint: "A bench to work at" },
  { value: "PHYSICS_LAB", label: "Physics lab", hint: "A bench to work at" },
];

export const ROOM_TYPE_LABEL: Record<RoomType, string> = Object.fromEntries(
  ROOM_TYPES.map(({ value, label }) => [value, label]),
) as Record<RoomType, string>;

export const DAY_LABEL: Record<RoomDay, string> = {
  SATURDAY: "Saturday",
  SUNDAY: "Sunday",
  MONDAY: "Monday",
  TUESDAY: "Tuesday",
  WEDNESDAY: "Wednesday",
  THURSDAY: "Thursday",
};

export const DAY_ORDER = Object.keys(DAY_LABEL) as RoomDay[];

export const REASON_LABEL: Record<RoomRequestReason, string> = {
  PROJECT: "Working on a project",
  STUDY: "Studying for a quiz or exam",
  OFFICE_HOURS: "Office hours with a TA",
  OTHER: "Other",
};

export const STATUS_LABEL: Record<RoomRequestStatus, string> = {
  PENDING: "Pending",
  APPROVED: "Accepted",
  REJECTED: "Rejected",
  CANCELLED: "Cancelled",
};

/** Period 6 runs after the last class, 17:30 to 20:00. */
export const AFTER_HOURS_PERIOD = 6;

/** "Period 2", or "After hours" for the evening period. */
export const periodName = (period: number) =>
  period === AFTER_HOURS_PERIOD ? "After hours" : `Period ${period}`;

/** "10:00 to 11:30", for sentences and labels. */
export const timeRange = (start: string, end: string) => `${start} to ${end}`;

/** "Sunday, 10:00 to 11:30" */
export const whenLabel = (day: RoomDay, start: string, end: string) =>
  `${DAY_LABEL[day]}, ${timeRange(start, end)}`;

/** "12 Dec to 17 Dec", from the week's Saturday and Thursday. */
export const weekLabel = ({ start, end }: WeekRange) =>
  `${formatShortDate(`${start}T12:00:00Z`)} to ${formatShortDate(`${end}T12:00:00Z`)}`;
