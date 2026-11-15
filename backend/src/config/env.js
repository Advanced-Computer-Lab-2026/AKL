/**
 * @file env.js
 * @description Manages application environment variables and ensures required configurations are present.
 */

require("dotenv").config();

/**
 * Validates that a required environment variable is present.
 *
 * @param {string} name - The name of the environment variable.
 * @param {any} value - The value of the environment variable.
 * @returns {any} The value of the environment variable if present.
 * @throws {Error} If the environment variable is missing.
 */
const required = (name, value) => {
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }

  return value;
};

/**
 * Immutable environment configuration object.
 * @type {Object}
 * @property {string} nodeEnv - The current Node.js environment (e.g., 'development', 'production').
 * @property {number} port - The port number on which the server will listen.
 * @property {string} mongodbUri - The MongoDB connection string.
 * @property {string} jwtSecret - The secret key used for signing JWTs.
 * @property {string} accessTokenTtl - The time-to-live for access tokens.
 * @property {string} clientOrigin - The frontend origin allowed by CORS.
 * @property {string|undefined} seedPassword - Optional password for seeded dev accounts.
 */
const env = Object.freeze({
  stripeSecretKey: process.env.STRIPE_SECRET_KEY || undefined,
  stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET || undefined,
  nodeEnv: process.env.NODE_ENV || "development",
  port: Number(process.env.PORT || 5050),
  mongodbUri: required("MONGODB_URI", process.env.MONGODB_URI),
  jwtSecret: required("JWT_SECRET", process.env.JWT_SECRET),
  accessTokenTtl: required("ACCESS_TOKEN_TTL", process.env.ACCESS_TOKEN_TTL),
  clientOrigin: process.env.CLIENT_ORIGIN || "http://localhost:5173",
  seedPassword: process.env.SEED_PASSWORD || undefined,
  smtpHost: process.env.SMTP_HOST || undefined,
  smtpPort: Number(process.env.SMTP_PORT || 587),
  smtpUser: process.env.SMTP_USER || undefined,
  smtpPass: process.env.SMTP_PASS || undefined,
  smtpFrom: process.env.SMTP_FROM || process.env.SMTP_USER || undefined,
  universityTimezone: process.env.UNIVERSITY_TIMEZONE || "Africa/Cairo",
  googleCalendarClientId: process.env.GOOGLE_CALENDAR_CLIENT_ID || undefined,
  googleCalendarClientSecret: process.env.GOOGLE_CALENDAR_CLIENT_SECRET || undefined,
  googleCalendarRedirectUri: process.env.GOOGLE_CALENDAR_REDIRECT_URI || undefined,
  microsoftCalendarClientId: process.env.MICROSOFT_CALENDAR_CLIENT_ID || undefined,
  microsoftCalendarClientSecret: process.env.MICROSOFT_CALENDAR_CLIENT_SECRET || undefined,
  microsoftCalendarRedirectUri: process.env.MICROSOFT_CALENDAR_REDIRECT_URI || undefined,
  advisingReminderDaysBefore: Number(process.env.ADVISING_REMINDER_DAYS_BEFORE || 3),
});

/** Minimum JWT secret length; shorter secrets are too easy to brute-force. */
const MIN_JWT_SECRET_LENGTH = 32;

if (env.jwtSecret.length < MIN_JWT_SECRET_LENGTH) {
  throw new Error(
    `JWT_SECRET must be at least ${MIN_JWT_SECRET_LENGTH} characters long`,
  );
}

if (!Number.isInteger(env.port) || env.port < 1 || env.port > 65535) {
  throw new Error("PORT must be an integer between 1 and 65535");
}

module.exports = env;

if (env.stripeSecretKey && !env.stripeSecretKey.startsWith("sk_test_")) throw new Error("Only Stripe sandbox keys are allowed");
