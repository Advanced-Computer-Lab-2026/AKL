import type { Day, SlotChangeStatus, SlotType } from "./types";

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

/** "Sat 08:15–09:45" */
export function formatSlotTime(slot: {
  day: Day;
  startTime: string;
  endTime: string;
}) {
  return `${DAY_LABEL[slot.day]} ${slot.startTime}–${slot.endTime}`;
}

/** "28 of 30" */
export function formatSeats(seatsLeft: number, maxCapacity: number) {
  return `${seatsLeft} of ${maxCapacity}`;
}

/** "18 Nov 2026" */
export function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
