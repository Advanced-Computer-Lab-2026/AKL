/**
 * @file termDates.js
 * @description Date rules for academic terms (Req 17, 18): parsing date-only
 * strings, the ordering rules between a term's dates, and the derived status.
 * Pure functions, no database access, so the rules live in one place and are
 * used by the service (create and update) and the seed data.
 */

const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const ACADEMIC_YEAR_PATTERN = /^(\d{4})-(\d{4})$/;

/** Derived, never stored: where a term is relative to now. */
const TermStatus = Object.freeze({
  UPCOMING: "UPCOMING",
  CURRENT: "CURRENT",
  PAST: "PAST",
});

/**
 * Dates are entered as calendar days. A day that starts something is stored at
 * its first instant and a day that ends something at its last instant (UTC), so
 * "blocked after the deadline" still allows the whole deadline day.
 */
const START_OF_DAY = "T00:00:00.000Z";
const END_OF_DAY = "T23:59:59.999Z";

const TERM_DATE_FIELDS = Object.freeze({
  termStart: START_OF_DAY,
  teachingStart: START_OF_DAY,
  teachingEnd: END_OF_DAY,
  termEnd: END_OF_DAY,
  advisingDeadline: END_OF_DAY,
  swapDeadline: END_OF_DAY,
});

const toDateOnly = (date) => new Date(date).toISOString().slice(0, 10);

/** True for "YYYY-MM-DD" strings that are real calendar days (rejects 2026-02-31). */
const isDateOnly = (value) =>
  typeof value === "string" &&
  DATE_ONLY_PATTERN.test(value) &&
  toDateOnly(`${value}${START_OF_DAY}`) === value;

/** True for "YYYY-YYYY" where the second year follows the first (e.g. 2026-2027). */
const isAcademicYear = (value) => {
  const match = ACADEMIC_YEAR_PATTERN.exec(value ?? "");
  return Boolean(match) && Number(match[2]) === Number(match[1]) + 1;
};

/**
 * Turns the date-only strings present in `input` into stored Dates.
 *
 * @param {Object<string, string>} input - Any subset of the term date fields.
 * @returns {Object<string, Date>} Only the fields that were given.
 */
const toTermDates = (input) =>
  Object.fromEntries(
    Object.entries(TERM_DATE_FIELDS)
      .filter(([field]) => input[field] !== undefined)
      .map(([field, time]) => [field, new Date(`${input[field]}${time}`)]),
  );

/** The inverse of `toTermDates`, for responses: Dates back to "YYYY-MM-DD". */
const fromTermDates = (term) =>
  Object.fromEntries(
    Object.keys(TERM_DATE_FIELDS).map((field) => [field, toDateOnly(term[field])]),
  );

/**
 * Checks the ordering rules between all six dates of a term.
 *
 * @param {Object<string, Date>} dates - All six term date fields.
 * @returns {{ field: string, message: string }[]} One entry per broken rule.
 */
const findTermDateIssues = (dates) => {
  const issues = [];
  const at = (field) => new Date(dates[field]).getTime();
  const report = (field, message) => issues.push({ field, message });

  if (at("termEnd") < at("termStart")) {
    report("termEnd", "Term end can't be before the term starts.");
  }
  if (at("teachingStart") < at("termStart")) {
    report("teachingStart", "Teaching start can't be before the term starts.");
  }
  if (at("teachingEnd") <= at("teachingStart")) {
    report("teachingEnd", "Teaching end must be after teaching start.");
  }
  if (at("teachingEnd") > at("termEnd")) {
    report("teachingEnd", "Teaching end can't be after the term ends.");
  }
  for (const [field, label] of [
    ["advisingDeadline", "Advising deadline"],
    ["swapDeadline", "Swap deadline"],
  ]) {
    if (at(field) < at("termStart") || at(field) > at("termEnd")) {
      report(field, `${label} must fall within the term.`);
    }
  }

  return issues;
};

/** Where the term is relative to `now`: upcoming, in progress, or over. */
const getTermStatus = (term, now = new Date()) => {
  if (now < new Date(term.termStart)) return TermStatus.UPCOMING;
  if (now > new Date(term.termEnd)) return TermStatus.PAST;
  return TermStatus.CURRENT;
};

module.exports = {
  TermStatus,
  TERM_DATE_FIELDS,
  isDateOnly,
  isAcademicYear,
  toTermDates,
  fromTermDates,
  findTermDateIssues,
  getTermStatus,
};
