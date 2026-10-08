/**
 * @file academicTerm.validator.js
 * @description Request body schemas for creating and updating academic terms.
 * These check the shape of each field. The rules between dates (ordering,
 * overlap) need the other dates and the database, so they live in
 * academicTerm.service.js.
 */

const { z } = require("zod");
const { Season } = require("../models/enums");
const { isAcademicYear, isDateOnly } = require("../utils/termDates");

const dateField = (label) =>
  z
    .string({ error: `${label} is required` })
    .refine(isDateOnly, { error: `${label} must be a real date (YYYY-MM-DD)` });

const academicYear = z
  .string({ error: "Academic year is required" })
  .trim()
  .refine(isAcademicYear, {
    error: "Academic year must be two consecutive years, like 2026-2027",
  });

const season = z.enum(Object.values(Season), {
  error: `Season must be one of ${Object.values(Season).join(", ")}`,
});

const dateFields = {
  termStart: dateField("Term start"),
  termEnd: dateField("Term end"),
  teachingStart: dateField("Teaching start"),
  teachingEnd: dateField("Teaching end"),
  advisingDeadline: dateField("Advising deadline"),
  swapDeadline: dateField("Swap deadline"),
};

/** POST /api/academic-terms body. */
const createTermSchema = z.object({ academicYear, season, ...dateFields });

const locked = (label) =>
  z.never({ error: `${label} can't be changed after the term is created` }).optional();

/**
 * PATCH /api/academic-terms/:termId body: any subset of the dates, at least one.
 * A term's identity (academic year and season) is fixed because offerings and
 * schedules reference it, so sending either is an error.
 */
const updateTermSchema = z
  .object({
    academicYear: locked("Academic year"),
    season: locked("Season"),
    ...Object.fromEntries(
      Object.entries(dateFields).map(([field, schema]) => [field, schema.optional()]),
    ),
  })
  .refine((body) => Object.keys(body).length > 0, {
    error: "Provide at least one date to update",
  });

module.exports = { createTermSchema, updateTermSchema };
