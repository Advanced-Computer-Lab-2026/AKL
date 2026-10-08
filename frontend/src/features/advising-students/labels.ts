import { MAJOR_LABEL, type Major } from "@/lib/academic-enums";

/** "READY_FOR_STUDENT_REVIEW" -> "Ready for student review" */
export function formatWorkflowStatus(status: string) {
  const text = status.replaceAll("_", " ").toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * "FAILED_COURSES" -> "Failed courses". Used for enum values (advising reasons,
 * request types) so the screen never shows raw enum text and no label table
 * has to be kept in step with the backend.
 */
export function formatEnumLabel(value: string) {
  const text = value.replaceAll("_", " ").toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** "CS" -> "Computer Science" (shared labels), unknown majors fall back to their code. */
export function formatMajor(major: string) {
  return MAJOR_LABEL[major as Major] ?? major;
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
