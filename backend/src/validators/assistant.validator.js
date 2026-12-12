/**
 * @file assistant.validator.js
 * @description Zod validation schemas for `/api/assistant` session lookup,
 * message dispatch, `danger: true` tool confirmation, snapshot revert, and backup restore.
 */

const { z } = require("zod");

const assistantRequestSchema = z.preprocess(
  (input) => {
    if (input && typeof input === "object" && !Array.isArray(input)) {
      const copy = { ...input };
      if (copy.message === undefined && typeof copy.mesage === "string") {
        copy.message = copy.mesage;
      }
      return copy;
    }
    return input;
  },
  z.object({
    sessionId: z
      .string({ error: "sessionId is required" })
      .trim()
      .min(1, "sessionId is required")
      .max(128, "sessionId must be at most 128 characters"),
    message: z
      .string()
      .trim()
      .min(1, "Message cannot be empty")
      .max(16000, "Message must be at most 16000 characters")
      .optional(),
    context: z.record(z.string(), z.unknown()).optional(),
  }),
);

const assistantToolConfirmSchema = z.object({
  sessionId: z
    .string({ error: "sessionId is required" })
    .trim()
    .min(1, "sessionId is required")
    .max(128),
  callId: z
    .string({ error: "callId is required" })
    .trim()
    .min(1, "callId is required"),
  confirmed: z.boolean({ error: "confirmed boolean is required" }),
});

const assistantRevertSnapshotSchema = z.object({
  sessionId: z
    .string({ error: "sessionId is required" })
    .trim()
    .min(1, "sessionId is required")
    .max(128),
  snapshotId: z
    .string({ error: "snapshotId is required" })
    .trim()
    .min(1, "snapshotId is required"),
});

const assistantRestoreBackupSchema = z.object({
  sessionId: z
    .string({ error: "sessionId is required" })
    .trim()
    .min(1, "sessionId is required")
    .max(128),
});

module.exports = {
  assistantRequestSchema,
  assistantToolConfirmSchema,
  assistantRevertSnapshotSchema,
  assistantRestoreBackupSchema,
};
