/**
 * @file calendarSync.validator.js
 * @description Zod validation schemas for third-party calendar OAuth 2.0 connection and processed schedule synchronization (Req 116).
 */

const { z } = require("zod");
const { CalendarProvider } = require("../models/enums");

const providerEnum = z.enum(Object.values(CalendarProvider), {
  error: `Provider must be one of ${Object.values(CalendarProvider).join(", ")}`,
});

const redirectUriSchema = z
  .string()
  .trim()
  .url({ error: "Redirect URI must be a valid URL" })
  .optional();

/**
 * GET /api/schedules/me/calendar/oauth-url query schema.
 */
const oauthUrlQuerySchema = z.object({
  provider: providerEnum.default(CalendarProvider.GOOGLE),
  redirectUri: redirectUriSchema,
  loginHint: z
    .string()
    .trim()
    .toLowerCase()
    .email({ error: "Please enter a valid Gmail address" })
    .optional(),
});

/**
 * POST /api/schedules/me/calendar/callback body schema.
 * Uses strictObject so calendar passwords or unexpected credential fields are rejected.
 */
const oauthCallbackSchema = z.strictObject({
  code: z
    .string({ error: "Authorization code is required" })
    .trim()
    .min(1, { error: "Authorization code is required" }),
  state: z
    .string({ error: "OAuth state is required" })
    .trim()
    .min(1, { error: "OAuth state is required" }),
  redirectUri: redirectUriSchema,
});

/**
 * POST /api/schedules/me/calendar/sync body schema.
 */
const syncScheduleSchema = z.strictObject({
  provider: providerEnum.optional(),
});

/**
 * DELETE /api/schedules/me/calendar/connection query schema.
 */
const disconnectQuerySchema = z.object({
  provider: providerEnum.optional(),
});

module.exports = {
  oauthUrlQuerySchema,
  oauthCallbackSchema,
  syncScheduleSchema,
  disconnectQuerySchema,
};
