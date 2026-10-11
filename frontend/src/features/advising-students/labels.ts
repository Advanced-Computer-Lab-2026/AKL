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

