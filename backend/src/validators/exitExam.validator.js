const { z } = require("zod");
const { objectId, paginationQuery } = require("./common");

const toArray = (val) => {
  if (val === undefined || val === null || val === "") return undefined;
  if (Array.isArray(val)) return val;
  if (typeof val === "string")
    return val
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  return val;
};

/** POST /api/exit-exams/students/:studentId body (Req 108). */
const requestExitExamSchema = z.object({
  courseId: objectId("Course"),
  reason: z.enum(["NOT_OFFERED", "NO_VALID_PLACEMENT", "OTHER"], {
    error: "Choose why the course can't be placed",
  }),
  explanation: z
    .string()
    .trim()
    .min(
      1,
      "Explain why this is the only failed course that can't be placed before graduation",
    )
    .max(1000, "The explanation can be at most 1000 characters"),
});

/** GET /api/exit-exams query (Req 109). */
const exitExamListQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  status: z.preprocess(
    toArray,
    z
      .array(z.enum(["PENDING", "APPROVED", "REJECTED"]))
      .min(1)
      .optional(),
  ),
  ...paginationQuery,
});

/** POST /api/exit-exams/:id/decision body (Req 109). */
const decideExitExamSchema = z.object({
  outcome: z.enum(["APPROVED", "REJECTED"], {
    error: "Outcome must be APPROVED or REJECTED",
  }),
  note: z
    .string()
    .trim()
    .max(1000, "The note can be at most 1000 characters")
    .default(""),
});

module.exports = {
  requestExitExamSchema,
  exitExamListQuerySchema,
  decideExitExamSchema,
};
