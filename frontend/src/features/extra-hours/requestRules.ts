/**
 * The extra-hours rules (#83) the request form previews. The server applies
 * the same ones and has the final say (extraHoursRules.service.js `quote`).
 */
import type { OptionOffering } from "./types";

/** No schedule may exceed this many hours, with or without extra hours. */
export const MAX_TOTAL_HOURS = 34;
/** A student not graduating within a year gets at most this many above the allowance. */
export const MAX_EXTRA_HOURS = 3;
/** Per credit hour, in piastres: a course failed or not attended before costs more. */
export const RATE_CENTS = { NEW: 80000, REPEATED: 100000 } as const;

/** Catalogue hours are lecture + tutorial + lab. */
export const courseHours = ({ course }: OptionOffering) =>
  course.lectureHours + course.tutorialHours + course.labHours;

/** Whether the coordinator's evidence puts graduation within the next year. */
export function isGraduatingWithinYear(
  expectedGraduationDate: string | null | undefined,
  now = new Date(),
) {
  if (!expectedGraduationDate) return false;
  const graduation = new Date(expectedGraduationDate);
  const inAYear = new Date(now);
  inAYear.setFullYear(inAYear.getFullYear() + 1);
  return graduation >= now && graduation <= inAYear;
}

/**
 * The most hours the schedule may total once the request is granted. An
 * allowance of 0 means a bachelor project has used it up: every course is
 * extra hours, and the +3 cap doesn't apply.
 */
export const hourLimit = (allowance: number, graduatingWithinYear: boolean) =>
  graduatingWithinYear || allowance === 0
    ? MAX_TOTAL_HOURS
    : Math.min(MAX_TOTAL_HOURS, allowance + MAX_EXTRA_HOURS);

/** 240000 -> "EGP 2,400.00", the wallet's format. */
export const formatEgp = (cents: number) =>
  new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "EGP",
    currencyDisplay: "code",
  }).format(cents / 100);
