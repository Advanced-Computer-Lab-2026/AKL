/**
 * @file calendarSyncedEvent.schema.js
 * @description Embedded schema for CalendarSyncedEvent, mapping a schedule SlotGroup to an external calendar event ID (SchemaPlan.md section 8, Req 116).
 */

const { Schema, ref } = require("./schemaUtils");

// SchemaPlan.md section 8: CalendarSyncedEvent.
/**
 * Mongoose schema for CalendarSyncedEvent.
 * @type {mongoose.Schema}
 */
module.exports = new Schema(
  {
    /**
     * Reference to the SlotGroup synchronized to the third-party calendar.
     * @type {mongoose.Schema.Types.ObjectId}
     */
    slotGroup: ref("SlotGroup", true),
    /**
     * The provider's event identifier, kept so re-syncing replaces prior events idempotently.
     * @type {String}
     */
    externalEventId: { type: String, required: true },
  },
  { _id: false },
);
