import type { TermFormField, TermInput } from "./types";

export type TermFormValues = Record<TermFormField, string>;
export type TermFormErrors = Partial<Record<TermFormField, string>>;

const ACADEMIC_YEAR_PATTERN = /^(\d{4})-(\d{4})$/;

const REQUIRED_MESSAGES: Record<TermFormField, string> = {
  academicYear: "Enter the academic year, like 2026-2027.",
  season: "Choose a season.",
  termStart: "Enter the term start date.",
  termEnd: "Enter the term end date.",
  teachingStart: "Enter the teaching start date.",
  teachingEnd: "Enter the teaching end date.",
  advisingDeadline: "Enter the advising deadline.",
  swapDeadline: "Enter the swap deadline.",
};

function isConsecutiveYears(value: string) {
  const match = ACADEMIC_YEAR_PATTERN.exec(value);
  return match !== null && Number(match[2]) === Number(match[1]) + 1;
}

/**
 * Client-side checks for instant feedback. Same rules as the server
 * (backend/src/utils/termDates.js), which stays the authority. Dates are
 * "YYYY-MM-DD", so comparing the strings compares the days.
 */
export function validateTermForm(
  values: TermFormValues,
  { isEditing }: { isEditing: boolean },
): TermFormErrors {
  const errors: TermFormErrors = {};
  const fields = Object.keys(REQUIRED_MESSAGES) as TermFormField[];

  for (const field of fields) {
    if (!values[field].trim()) errors[field] = REQUIRED_MESSAGES[field];
  }

  if (
    !isEditing &&
    !errors.academicYear &&
    !isConsecutiveYears(values.academicYear.trim())
  ) {
    errors.academicYear =
      "Academic year must be two consecutive years, like 2026-2027.";
  }

  const { termStart, termEnd, teachingStart, teachingEnd } = values;
  const report = (field: TermFormField, message: string) => {
    errors[field] ??= message;
  };

  if (termStart && termEnd && termEnd < termStart) {
    report("termEnd", "Term end can't be before the term starts.");
  }
  if (termStart && teachingStart && teachingStart < termStart) {
    report("teachingStart", "Teaching start can't be before the term starts.");
  }
  if (teachingStart && teachingEnd && teachingEnd < teachingStart) {
    report("teachingEnd", "Teaching end must be after teaching start.");
  }
  if (termEnd && teachingEnd && teachingEnd > termEnd) {
    report("teachingEnd", "Teaching end can't be after the term ends.");
  }
  for (const [field, label] of [
    ["advisingDeadline", "Advising deadline"],
    ["swapDeadline", "Swap deadline"],
  ] as const) {
    const day = values[field];
    if (day && termStart && termEnd && (day < termStart || day > termEnd)) {
      report(field, `${label} must fall within the term.`);
    }
  }

  return errors;
}

export function hasErrors(errors: TermFormErrors) {
  return Object.keys(errors).length > 0;
}

/** Form values (all strings) for a new term or an existing one. */
export function toFormValues(term?: TermInput): TermFormValues {
  return {
    academicYear: term?.academicYear ?? "",
    season: term?.season ?? "WINTER",
    termStart: term?.termStart ?? "",
    termEnd: term?.termEnd ?? "",
    teachingStart: term?.teachingStart ?? "",
    teachingEnd: term?.teachingEnd ?? "",
    advisingDeadline: term?.advisingDeadline ?? "",
    swapDeadline: term?.swapDeadline ?? "",
  };
}
