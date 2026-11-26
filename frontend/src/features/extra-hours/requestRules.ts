/**
 * The extra-hours rules (#83) the request form previews. The server applies
 * the same ones and has the final say (extraHoursRules.service.js `quote`).
 */
import type { OptionOffering, Options } from "./types";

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

/** Where the request's hour limit comes from, in a sentence. */
export const limitExplanation = (
  allowance: number,
  graduatingWithinYear: boolean,
) =>
  graduatingWithinYear
    ? `Graduating within a year, so the limit is the ${MAX_TOTAL_HOURS} h maximum.`
    : allowance === 0
      ? `The bachelor project uses the allowance, so every course is extra hours and the limit is the ${MAX_TOTAL_HOURS} h maximum.`
      : `The limit is the allowance plus ${MAX_EXTRA_HOURS} h, at most ${MAX_TOTAL_HOURS} h.`;

/**
 * Why nothing can be requested for this student, or null when something can:
 * the draft isn't over the allowance, and every course that could be added
 * would pass the limit. `eligibleOfferings` null counts every offering.
 */
export function nothingToRequest(
  options: Options,
  eligibleOfferings: ReadonlySet<string> | null,
) {
  const drafted = new Set(
    options.schedule?.entries.map((entry) => entry.offering) ?? [],
  );
  const draft = options.offerings
    .filter(({ _id }) => drafted.has(_id))
    .reduce((sum, offering) => sum + courseHours(offering), 0);
  const allowance = options.allowance.standard;
  const limit = hourLimit(
    allowance,
    isGraduatingWithinYear(options.assessment?.expectedGraduationDate),
  );
  if (draft > allowance) return null;
  const canAdd = options.offerings.some(
    (offering) =>
      !drafted.has(offering._id) &&
      (!eligibleOfferings || eligibleOfferings.has(offering._id)) &&
      draft + courseHours(offering) <= limit,
  );
  if (canAdd) return null;
  const left = limit - draft;
  return `${options.student.fullName} can't be given extra hours. The draft is ${draft} h, within the ${allowance} h allowance, and the most allowed is ${limit} h in total. ${
    left > 0
      ? `Every course that could be added is longer than the ${left} h left.`
      : "No hours are left to add a course."
  }`;
}

/** 240000 -> "EGP 2,400.00", the wallet's format. */
export const formatEgp = (cents: number) =>
  new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "EGP",
    currencyDisplay: "code",
  }).format(cents / 100);
