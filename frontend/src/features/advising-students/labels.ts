/** "READY_FOR_STUDENT_REVIEW" -> "Ready for student review" */
export function formatWorkflowStatus(status: string) {
  const text = status.replaceAll("_", " ").toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** { "2026-2027", "WINTER" } -> "Winter 2026-2027" */
export function formatTerm(term: { academicYear: string; season: string }) {
  const season = term.season.charAt(0) + term.season.slice(1).toLowerCase();
  return `${season} ${term.academicYear}`;
}

const RELATIVE_TIME = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
const FULL_DATE_TIME = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
});

const UNITS: Array<[Intl.RelativeTimeFormatUnit, number]> = [
  ["year", 365 * 24 * 60 * 60],
  ["month", 30 * 24 * 60 * 60],
  ["week", 7 * 24 * 60 * 60],
  ["day", 24 * 60 * 60],
  ["hour", 60 * 60],
  ["minute", 60],
];

/** "2 days ago", "yesterday", "just now" */
export function formatRelativeTime(iso: string, now: Date = new Date()) {
  const seconds = Math.round((new Date(iso).getTime() - now.getTime()) / 1000);
  for (const [unit, size] of UNITS) {
    if (Math.abs(seconds) >= size) {
      return RELATIVE_TIME.format(Math.round(seconds / size), unit);
    }
  }
  return "just now";
}

/** "7 Oct 2026, 11:00" */
export function formatFullDateTime(iso: string) {
  return FULL_DATE_TIME.format(new Date(iso));
}
