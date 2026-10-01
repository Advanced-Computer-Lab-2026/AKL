/**
 * @file Notification.model.js
 * @description Mongoose model for Notification entities, handling system-to-user communication.
 */

const { mongoose, embedded, ref, timestamps } = require("./modelUtils");

// SchemaPlan.md section 3.1: notifications.
/**
 * Mongoose schema for Notification entities.
 * @type {mongoose.Schema}
 */
const notificationSchema = new mongoose.Schema(
  {
    /**
     * Reference to the User who should receive the notification.
     * @type {mongoose.Types.ObjectId}
     */
    recipient: ref("User", true),
    /**
     * Type of the notification (e.g., "SYSTEM", "ALERT").
     * @type {String}
     */
    type: { type: String, required: true },
    /**
     * Brief title of the notification.
     * @type {String}
     */
    title: { type: String, required: true },
    /**
     * Detailed message content of the notification.
     * @type {String}
     */
    message: { type: String, required: true },
    /**
     * Reference to a related entity (e.g., a specific schedule or transaction).
     * @type {embedded.RelatedEntity}
     */
    related: embedded.RelatedEntity,
    /**
     * Whether the recipient has read the notification.
     * @type {Boolean}
     */
    isRead: { type: Boolean, default: false },
  },
  timestamps,
);

notificationSchema.index({ recipient: 1, isRead: 1, createdAt: -1 });

module.exports = mongoose.model(
  "Notification",
  notificationSchema,
  "notifications",
);
