/**
 * @file assistant.validator.js
 * @description Zod validation schemas for `/api/assistant` session lookup and message dispatch.
 */

const { z } = require("zod");

/**
 * Accepts `{ sessionId }` (to fetch/construct the session) or `{ sessionId, message }`
 * (to run the message through the AI assistant pipeline). Also normalizes a `mesage`
 * key to `message` if sent by callers.
 */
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
      .max(4000, "Message must be at most 4000 characters")
      .optional(),
    context: z.record(z.string(), z.unknown()).optional(),
  }),
);

module.exports = {
  assistantRequestSchema,
};
