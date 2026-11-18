/**
 * @file advisingReminder.validator.js
 * @description Zod validation schema for triggering advising deadline reminders (Req 121).
 */

const { z } = require("zod");

const runDeadlineRemindersSchema = z
  .object({
    termId: z
      .string()
      .trim()
      .regex(/^[a-f\d]{24}$/i, { error: "Invalid term ID" })
      .optional(),
    forceWindow: z.boolean().optional(),
  })
  .passthrough();

module.exports = {
  runDeadlineRemindersSchema,
};
