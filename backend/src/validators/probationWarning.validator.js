/**
 * @file probationWarning.validator.js
 * @description Zod validation schema for evaluating consecutive probation semesters and sending termination warning emails (Req 118).
 */

const { z } = require("zod");

const runProbationWarningsSchema = z.strictObject({
  termId: z
    .string()
    .trim()
    .regex(/^[a-f\d]{24}$/i, { error: "Invalid term ID" })
    .optional(),
});

module.exports = {
  runProbationWarningsSchema,
};
