/**
 * @file probationWarning.validator.js
 * @description Zod validation schema for evaluating consecutive probation semesters and sending termination warning emails (Req 118).
 */

const { z } = require("zod");

const runProbationWarningsSchema = z
  .object({
    termId: z
      .string()
      .trim()
      .regex(/^[a-f\d]{24}$/i, { error: "Invalid term ID" })
      .optional(),
    email: z.string().trim().optional(),
    studentId: z.string().trim().optional(),
    force: z.boolean().optional(),
  })
  .passthrough();

module.exports = {
  runProbationWarningsSchema,
};
