import type { Season, TermStatus } from "./types";

export const SEASON_LABEL: Record<Season, string> = {
  WINTER: "Winter",
  SPRING: "Spring",
  SUMMER: "Summer",
};

export const SEASONS: readonly Season[] = ["WINTER", "SPRING", "SUMMER"];

export const TERM_STATUS_LABEL: Record<TermStatus, string> = {
  UPCOMING: "Upcoming",
  CURRENT: "Current",
  PAST: "Past",
};

/** "2026-09-01" -> "1 Sep 2026". Read as a calendar day so time zones can't shift it. */
export function formatTermDate(date: string) {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** "2026-09-01", "2027-01-31" -> "1 Sep 2026 – 31 Jan 2027" */
export function formatTermDateRange(start: string, end: string) {
  return `${formatTermDate(start)} – ${formatTermDate(end)}`;
}
