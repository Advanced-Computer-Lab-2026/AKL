/**
 * Every date and time the site shows goes through here, so they all read the same:
 * 12-hour clock ("8:00 am", "3:15 pm"), and "Today" / "Yesterday" in place of the date.
 */

const DATE = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

const DATE_UTC = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

/** Midnight of a local day, to compare days without the time. */
const startOfDay = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();

/** "Today", "Yesterday", or null for any other day. */
function dayWord(year: number, month: number, day: number, now: Date) {
  const days = Math.round(
    (startOfDay(now) - new Date(year, month, day).getTime()) / 86_400_000,
  );
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  return null;
}

/** 13, 15 -> "1:15 pm"; 8, 0 -> "8:00 am"; 0, 30 -> "12:30 am" */
function clock(hours: number, minutes: number) {
  const period = hours < 12 ? "am" : "pm";
  const hour = hours % 12 === 0 ? 12 : hours % 12;
  return `${hour}:${String(minutes).padStart(2, "0")} ${period}`;
}

/** A clock time stored as "HH:mm": "08:15" -> "8:15 am", "13:00" -> "1:00 pm". */
export function formatClock(time: string) {
  const [hours, minutes] = time.split(":").map(Number);
  if (Number.isNaN(hours) || Number.isNaN(minutes)) return time;
  return clock(hours, minutes);
}

/** "08:15", "09:45" -> "8:15 am - 9:45 am" */
export function formatClockRange(start: string, end: string) {
  return `${formatClock(start)} - ${formatClock(end)}`;
}

/** The time of a moment: "3:15 pm". */
export function formatTime(value: string | number | Date) {
  const date = new Date(value);
  return clock(date.getHours(), date.getMinutes());
}

/** A moment's day: "Today", "Yesterday" or "9 Oct 2026". */
export function formatDate(
  value: string | number | Date,
  now: Date = new Date(),
) {
  const date = new Date(value);
  return (
    dayWord(date.getFullYear(), date.getMonth(), date.getDate(), now) ??
    DATE.format(date)
  );
}

const SHORT_DATE = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
});

/** A moment's day where space is tight: "Today", "Yesterday" or "9 Oct". */
export function formatShortDate(
  value: string | number | Date,
  now: Date = new Date(),
) {
  const date = new Date(value);
  return (
    dayWord(date.getFullYear(), date.getMonth(), date.getDate(), now) ??
    SHORT_DATE.format(date)
  );
}

/** A moment: "Today, 3:15 pm", "Yesterday, 1:00 am" or "9 Oct 2026, 3:15 pm". */
export function formatDateTime(
  value: string | number | Date,
  now: Date = new Date(),
) {
  return `${formatDate(value, now)}, ${formatTime(value)}`;
}

/**
 * A calendar day stored as "2026-09-01" (or a midnight-UTC timestamp), read as
 * that day wherever the viewer is: "Today", "Yesterday" or "1 Sep 2026".
 */
export function formatCalendarDate(value: string, now: Date = new Date()) {
  const date = new Date(
    /^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00Z` : value,
  );
  return (
    dayWord(
      date.getUTCFullYear(),
      date.getUTCMonth(),
      date.getUTCDate(),
      now,
    ) ?? DATE_UTC.format(date)
  );
}
