/**
 * @file academicTerm.service.js
 * @description Administrator CRUD for academic terms (SchemaPlan.md 3.2, Req 17-18).
 * Owns the rules that need other dates or the database: date ordering across
 * the six dates, a unique academic year + season, and no overlap between terms
 * (the app resolves "the current term" from the dates, so two terms must never
 * cover the same day).
 */

const { mongoose } = require("../models/modelUtils");
const { AcademicTerm } = require("../models");
const AppError = require("../utils/AppError");
const {
  TERM_DATE_FIELDS,
  findTermDateIssues,
  fromTermDates,
  getTermStatus,
  toTermDates,
} = require("../utils/termDates");

const label = (term) => `${term.academicYear} ${term.season.toLowerCase()}`;

/** The API shape of a term: dates as "YYYY-MM-DD" plus the derived status. */
const toTermDto = (term) => ({
  id: String(term._id),
  academicYear: term.academicYear,
  season: term.season,
  ...fromTermDates(term),
  status: getTermStatus(term),
  createdAt: term.createdAt,
  updatedAt: term.updatedAt,
});

/** @throws {AppError} 400 VALIDATION_ERROR with `fieldErrors` keyed like the request body. */
const assertDatesValid = (dates) => {
  const issues = findTermDateIssues(dates);
  if (issues.length === 0) return;

  const fieldErrors = {};
  for (const { field, message } of issues) {
    (fieldErrors[field] ??= []).push(message);
  }
  throw new AppError(
    issues.map(({ message }) => message).join(" "),
    400,
    "VALIDATION_ERROR",
    { fieldErrors },
  );
};

const alreadyExists = ({ academicYear, season }) =>
  new AppError(
    `A term for ${academicYear} ${season.toLowerCase()} already exists.`,
    409,
    "TERM_ALREADY_EXISTS",
  );

/** @throws {AppError} 409 TERM_OVERLAP when another term covers any day of these dates. */
const assertNoOverlap = async ({ termStart, termEnd }, excludeId) => {
  const filter = { termStart: { $lte: termEnd }, termEnd: { $gte: termStart } };
  if (excludeId) filter._id = { $ne: excludeId };

  const clash = await AcademicTerm.findOne(filter)
    .select("academicYear season")
    .lean();
  if (clash) {
    throw new AppError(
      `These dates overlap the ${label(clash)} term. Terms can't cover the same days.`,
      409,
      "TERM_OVERLAP",
    );
  }
};

const findTerm = async (termId) => {
  if (!mongoose.isValidObjectId(termId)) {
    throw new AppError("Invalid term ID.", 400, "INVALID_TERM_ID");
  }
  const term = await AcademicTerm.findById(termId);
  if (!term) {
    throw new AppError("Academic term not found.", 404, "TERM_NOT_FOUND");
  }
  return term;
};

/**
 * @param {{ _id: unknown }} actor - The administrator (createdBy).
 * @param {Object} body - A validated createTermSchema body.
 * @returns {Promise<Object>} The new term.
 * @throws {AppError} 400 bad date order, 409 duplicate or overlapping term.
 */
const createTerm = async (actor, body) => {
  const { academicYear, season } = body;
  const dates = toTermDates(body);
  assertDatesValid(dates);

  if (await AcademicTerm.findOne({ academicYear, season }).select("_id").lean()) {
    throw alreadyExists(body);
  }
  await assertNoOverlap(dates);

  try {
    const term = await AcademicTerm.create({
      academicYear,
      season,
      ...dates,
      createdBy: actor._id,
    });
    return toTermDto(term);
  } catch (error) {
    throw error.code === 11000 ? alreadyExists(body) : error;
  }
};

/**
 * Updates any subset of a term's dates. The ordering and overlap rules are
 * checked against the term as it would be after the change.
 *
 * @param {{ _id: unknown }} actor - The administrator (updatedBy).
 * @param {string} termId
 * @param {Object} body - A validated updateTermSchema body.
 * @returns {Promise<Object>} The updated term.
 * @throws {AppError} 400 invalid id or date order, 404 unknown term, 409 overlap.
 */
const updateTerm = async (actor, termId, body) => {
  const term = await findTerm(termId);
  const merged = {
    ...Object.fromEntries(
      Object.keys(TERM_DATE_FIELDS).map((field) => [field, term[field]]),
    ),
    ...toTermDates(body),
  };
  assertDatesValid(merged);
  await assertNoOverlap(merged, term._id);

  term.set({ ...merged, updatedBy: actor._id });
  await term.save();
  return toTermDto(term);
};

/** All terms, newest first. */
const listTerms = async () => {
  const terms = await AcademicTerm.find().sort({ termStart: -1 }).lean();
  return terms.map(toTermDto);
};

const getTerm = async (termId) => toTermDto(await findTerm(termId));

module.exports = { createTerm, updateTerm, listTerms, getTerm, toTermDto };
