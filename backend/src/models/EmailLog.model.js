/**
 * @file EmailLog.model.js
 * @description Mongoose model for EmailLog entities, providing an append-only record of all sent emails.
 */

const { mongoose, Schema, ref } = require("./modelUtils");

// SchemaPlan.md section 3.1: emailLogs. This collection is append-only.
/**
 * Mongoose schema for EmailLog entities.
 * @type {mongoose.Schema}
 */
const emailLogSchema = new mongoose.Schema(
  {
    /**
     * List of User references who received the email.
     * @type {mongoose.Types.ObjectId[]}
     */
    recipients: { type: [ref("User")], required: true },
    /**
     * Snapshot of the email addresses at the time of sending.
     * @type {String[]}
     */
    toSnapshot: { type: [String], required: true },
    /**
     * Reference to the MailingList used if the email was sent to a group.
     * @type {mongoose.Types.ObjectId}
     */
    mailingList: ref("MailingList"),
    /**
     * Subject line of the email.
     * @type {String}
     */
    subject: { type: String, required: true },
    /**
     * The template identifier used for the email body.
     * @type {String}
     */
    template: { type: String, required: true },
    /**
     * Type of the related entity that triggered this email.
     * @type {String}
     */
    relatedEntityType: String,
    /**
     * ID of the related entity that triggered this email.
     * @type {mongoose.Schema.Types.ObjectId}
     */
    relatedEntityId: Schema.Types.ObjectId,
    /**
     * Reference to the User who sent the email.
     * @type {mongoose.Types.ObjectId}
     */
    sentBy: ref("User"),
    /**
     * The timestamp when the email was sent.
     * @type {Date}
     */
    sentAt: { type: Date, required: true },
    /**
     * Delivery status of the email (e.g., "SENT", "FAILED").
     * @type {String}
     */
    status: { type: String, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

emailLogSchema.index({ sentBy: 1, sentAt: -1 });
emailLogSchema.index({ recipients: 1, sentAt: -1 });
emailLogSchema.index({ mailingList: 1 });

module.exports = mongoose.model("EmailLog", emailLogSchema, "emailLogs");
