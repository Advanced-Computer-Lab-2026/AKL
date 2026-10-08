import type { Day, ScheduleView } from "./types";

export const DAY_LABEL: Record<Day, string> = {
  SATURDAY: "Sat",
  SUNDAY: "Sun",
  MONDAY: "Mon",
  TUESDAY: "Tue",
  WEDNESDAY: "Wed",
  THURSDAY: "Thu",
};

/** Sunday-first, matching Date#getDay(). */
const JS_DAY: Day[] = [
  "SUNDAY",
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "SATURDAY",
  "SATURDAY",
];

export function todayKey(now = new Date()): Day | null {
  const day = now.getDay();
  // Friday has no sessions.
  return day === 5 ? null : JS_DAY[day];
}

/** "08:30" -> 8.5 */
export function toHours(time: string) {
  const [h, m] = time.split(":").map(Number);
  return h + m / 60;
}

/** Whole-hour range covering every session, at least 8:00-14:00. */
export function hourRange(schedule: ScheduleView) {
  const sessions = Object.values(schedule.week).flat();
  const start = Math.min(
    8,
    ...sessions.map((s) => Math.floor(toHours(s.startTime))),
  );
  const end = Math.max(
    14,
    ...sessions.map((s) => Math.ceil(toHours(s.endTime))),
  );
  return { start, end };
}

/** Stable colour slot (1-3) per course code. */
export function courseSlot(schedule: ScheduleView, code: string) {
  const index = schedule.courses.findIndex((c) => c.course.code === code);
  return ((Math.max(index, 0) % 3) + 1) as 1 | 2 | 3;
}

export const SLOT_CLASS = {
  1: "bg-course-1 text-course-1-foreground",
  2: "bg-course-2 text-course-2-foreground",
  3: "bg-course-3 text-course-3-foreground",
} as const;

export const SLOT_BAR_CLASS = {
  1: "bg-course-1",
  2: "bg-course-2",
  3: "bg-course-3",
} as const;
