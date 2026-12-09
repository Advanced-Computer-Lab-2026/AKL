/**
 * @file messaging.validator.js
 * @description zod schemas for the messaging API (/api/messages).
 */

const { z } = require("zod");
const { objectId } = require("./common");

/** POST /conversations/advising: advisors say which student, students omit it. */
const openAdvisingSchema = z.strictObject({
  studentId: objectId("Student").optional(),
});

/** POST /conversations/session. */
const openSessionSchema = z.strictObject({
  sessionId: objectId("Session"),
});

/** POST /conversations/:conversationId/messages. */
const sendMessageSchema = z.strictObject({
  body: z
    .string({ error: "Write a message" })
    .trim()
    .min(1, "Write a message")
    .max(2000, "Keep a message under 2000 characters"),
});

/** GET /conversations/:conversationId/messages: `before` is the oldest message already loaded. */
const listMessagesQuery = z.object({
  before: z.iso.datetime({ error: "before must be a date and time" }).optional(),
});

module.exports = { openAdvisingSchema, openSessionSchema, sendMessageSchema, listMessagesQuery };
