import type { TermStatus } from "./types";
import { formatCalendarDate } from "@/lib/dateTime";

export const TERM_STATUS_LABEL: Record<TermStatus, string> = {
  UPCOMING: "Upcoming",
  CURRENT: "Current",
  PAST: "Past",
};

/** "2026-09-01" -> "1 Sep 2026" ("Today" / "Yesterday"). Read as a calendar day so time zones can't shift it. */
export const formatTermDate = (date: string) => formatCalendarDate(date);

/** "2026-09-01", "2027-01-31" -> "1 Sep 2026 – 31 Jan 2027" */
export function formatTermDateRange(start: string, end: string) {
  return `${formatTermDate(start)} – ${formatTermDate(end)}`;
}
