const { z } = require("zod");
const { objectId, paginationQuery } = require("./common");
const { isDateOnly } = require("../utils/termDates");

/** An optional "YYYY-MM-DD" filter date; an empty value means no filter. */
const optionalDate = (label) =>
  z
    .string()
    .trim()
    .optional()
    .transform((value) => value || undefined)
    .refine((value) => value === undefined || isDateOnly(value), {
      error: `${label} must be a real date (YYYY-MM-DD)`,
    });

/** GET /api/graduation-plans/candidates query. */
const candidatesQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  ...paginationQuery,
});

/**
 * POST/PUT /api/graduation-plans/students/:studentId (and /submit) body: the
 * courses assigned to plan terms so far, the Summers added (by academic year)
 * and how many terms were added after semester 10.
 */
const createPlanSchema = z.object({
  assignments: z
    .array(
      z.object({
        courseId: objectId("Course"),
        season: z.enum(["WINTER", "SPRING", "SUMMER"]),
        academicYear: z.string().regex(/^\d{4}-\d{4}$/, "academicYear must look like 2026-2027"),
      }),
    )
    .max(80, "A plan cannot hold more than 80 courses")
    .default([]),
  summers: z
    .array(z.string().regex(/^\d{4}-\d{4}$/, "A Summer's academic year must look like 2026-2027"))
    .max(20)
    .default([]),
  extraTerms: z.number().int().min(0).max(20).default(0),
});

const toArray = (val) => {
  if (val === undefined || val === null || val === "") return undefined;
  if (Array.isArray(val)) return val;
  if (typeof val === "string") return val.split(",").map((s) => s.trim()).filter(Boolean);
  return val;
};

/**
 * GET /api/graduation-plans query (Reqs 110-112): q matches a student ID or the
 * advisor's name or GUC email; status, advisor and the submission date range filter.
 */
const submittedPlansQuerySchema = z
  .object({
    q: z.string().trim().max(100).optional(),
    status: z.preprocess(
      toArray,
      z.array(z.enum(["SUBMITTED", "ACCEPTED", "REJECTED"])).min(1).optional(),
    ),
    advisor: z.preprocess(
      toArray,
      z.array(objectId("Advisor")).min(1).optional(),
    ),
    submittedFrom: optionalDate("Submitted from"),
    submittedTo: optionalDate("Submitted to"),
    ...paginationQuery,
  })
  .refine((query) => !query.submittedFrom || !query.submittedTo || query.submittedFrom <= query.submittedTo, {
    error: "Submitted from must be on or before submitted to",
    path: ["submittedTo"],
  });

/** POST /api/graduation-plans/:planId/decision body (Req 113). */
const decidePlanSchema = z
  .object({
    outcome: z.enum(["ACCEPTED", "REJECTED"], { error: "Outcome must be ACCEPTED or REJECTED" }),
    note: z.string().trim().max(1000, "The note can be at most 1000 characters").default(""),
  })
  .refine((body) => body.outcome === "ACCEPTED" || body.note.length > 0, {
    error: "Say what needs fixing when rejecting a plan",
    path: ["note"],
  });

module.exports = { candidatesQuerySchema, createPlanSchema, submittedPlansQuerySchema, decidePlanSchema };
