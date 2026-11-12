/**
 * @file CalendarConnection.model.js
 * @description Mongoose model for CalendarConnection entities, storing student OAuth 2.0 tokens and synced event mappings for third-party calendars without ever storing calendar passwords (SchemaPlan.md section 8, Req 116).
 */

const { mongoose, embedded, values, ref } = require("./modelUtils");

// SchemaPlan.md section 8: calendarConnections.
/**
 * Mongoose schema for CalendarConnection entities.
 * @type {mongoose.Schema}
 */
const calendarConnectionSchema = new mongoose.Schema(
  {
    /**
     * Reference to the User (student) who owns this calendar connection.
     * @type {mongoose.Types.ObjectId}
     */
    student: ref("User", true),
    /**
     * The supported third-party OAuth calendar provider (GOOGLE or MICROSOFT).
     * @type {String}
     */
    provider: {
      type: String,
      enum: values("CalendarProvider"),
      required: true,
    },
    /**
     * Email address of the connected third-party calendar account.
     * @type {String}
     */
    connectedEmail: { type: String, trim: true, lowercase: true },
    /**
     * Target calendar identifier on the provider (defaults to "primary").
     * @type {String}
     */
    calendarId: { type: String, default: "primary" },
    /**
     * OAuth 2.0 access token (never returned in normal queries).
     * @type {String}
     */
    accessToken: { type: String, required: true, select: false },
    /**
     * OAuth 2.0 refresh token (never returned in normal queries).
     * @type {String}
     */
    refreshToken: { type: String, select: false },
    /**
     * Expiration timestamp of the current access token.
     * @type {Date}
     */
    tokenExpiresAt: { type: Date },
    /**
     * Granted OAuth scopes.
     * @type {String[]}
     */
    scopes: { type: [String], default: [] },
    /**
     * Reference to the AcademicTerm most recently synchronized to this calendar.
     * @type {mongoose.Types.ObjectId}
     */
    lastSyncedTerm: ref("AcademicTerm"),
    /**
     * Timestamp of the most recent successful schedule synchronization.
     * @type {Date}
     */
    lastSyncedAt: { type: Date },
    /**
     * External event IDs created during the last synchronization so re-syncs can replace them idempotently.
     * @type {embedded.CalendarSyncedEvent[]}
     */
    syncedEvents: { type: [embedded.CalendarSyncedEvent], default: [] },
  },
  { timestamps: true },
);

calendarConnectionSchema.index({ student: 1, provider: 1 }, { unique: true });

module.exports = mongoose.model(
  "CalendarConnection",
  calendarConnectionSchema,
  "calendarConnections",
);
