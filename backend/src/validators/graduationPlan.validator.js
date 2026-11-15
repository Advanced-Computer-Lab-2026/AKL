const { z } = require("zod");
const { objectId, paginationQuery } = require("./common");

/** GET /api/graduation-plans/candidates query. */
const candidatesQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  ...paginationQuery,
});

/** POST/PUT /api/graduation-plans/students/:studentId body: the courses assigned to plan terms so far. */
const createPlanSchema = z.object({
  assignments: z
    .array(
      z.object({
        courseId: objectId("Course"),
        season: z.enum(["WINTER", "SPRING", "SUMMER"]),
        academicYear: z.string().regex(/^\d{4}-\d{4}$/, "academicYear must look like 2026-2027"),
      }),
    )
    .max(60, "A plan cannot hold more than 60 courses")
    .default([]),
});

module.exports = { candidatesQuerySchema, createPlanSchema };
