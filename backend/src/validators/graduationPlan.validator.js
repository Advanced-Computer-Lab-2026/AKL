const { z } = require("zod");
const { objectId, paginationQuery } = require("./common");

/** GET /api/graduation-plans/candidates query. */
const candidatesQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  ...paginationQuery,
});

/** POST /api/graduation-plans/students/:studentId body: the courses placed in the plan so far. */
const createPlanSchema = z.object({
  courseIds: z.array(objectId("Course")).max(50, "A plan cannot hold more than 50 courses").default([]),
});

module.exports = { candidatesQuerySchema, createPlanSchema };
