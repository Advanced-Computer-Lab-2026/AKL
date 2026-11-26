import type { Day, SlotChangeStatus, SlotType } from "./types";
import { formatClockRange } from "@/lib/dateTime";

export const STATUS_LABEL: Record<SlotChangeStatus, string> = {
  PENDING: "Pending",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  WITHDRAWN: "Withdrawn",
};

export const STATUS_TONE = {
  PENDING: "active",
  APPROVED: "on",
  REJECTED: "off",
  WITHDRAWN: "muted",
} as const satisfies Record<SlotChangeStatus, string>;

export const STATUS_OPTIONS: readonly SlotChangeStatus[] = [
  "PENDING",
  "APPROVED",
  "REJECTED",
  "WITHDRAWN",
];

export const SLOT_TYPE_LABEL: Record<SlotType, string> = {
  LECTURE: "Lecture",
  TUTORIAL: "Tutorial",
  LAB: "Lab",
};

const DAY_LABEL: Record<Day, string> = {
  SATURDAY: "Sat",
  SUNDAY: "Sun",
  MONDAY: "Mon",
  TUESDAY: "Tue",
  WEDNESDAY: "Wed",
  THURSDAY: "Thu",
  FRIDAY: "Fri",
};

/** "Sat 08:15-09:45" */
export function formatSlotTime(slot: {
  day: Day;
  startTime: string;
  endTime: string;
}) {
  return `${DAY_LABEL[slot.day]} ${formatClockRange(slot.startTime, slot.endTime)}`;
}

/** "28 of 30" */
export function formatSeats(seatsLeft: number, maxCapacity: number) {
  return `${seatsLeft} of ${maxCapacity}`;
}

/** "Today", "Yesterday" or "18 Nov 2026" */
export { formatDate } from "@/lib/dateTime";
