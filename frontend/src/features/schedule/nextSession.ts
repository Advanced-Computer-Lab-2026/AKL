import type { Day, ScheduleSession, ScheduleView } from "./types";

/** Indexed by Date#getDay(). */
const WEEKDAYS: Day[] = [
  "SUNDAY",
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "FRIDAY",
  "SATURDAY",
];

export interface UpcomingSession {
  session: ScheduleSession;
  /** 0 = today */
  daysAhead: number;
  isNow: boolean;
  /** The day the class takes place. */
  date: Date;
}

/** The class in progress, or else the next one within the coming week. */
export function nextSession(
  week: ScheduleView["week"],
  now: Date = new Date(),
): UpcomingSession | null {
  const clock = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;

  // 7 is the same weekday next week, for a class that already ended today.
  for (let daysAhead = 0; daysAhead <= 7; daysAhead += 1) {
    const date = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + daysAhead,
    );
    const [session] = (week[WEEKDAYS[date.getDay()]] ?? [])
      .filter((s) => daysAhead > 0 || s.endTime > clock)
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
    if (session) {
      const isNow = daysAhead === 0 && session.startTime <= clock;
      return { session, daysAhead, isNow, date };
    }
  }
  return null;
}
