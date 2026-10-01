const { mongoose, Schema, ref } = require("./modelUtils");

// SchemaPlan.md section 3.1: emailLogs. This collection is append-only.
const emailLogSchema = new mongoose.Schema(
  {
    recipients: { type: [ref("User")], required: true },
    toSnapshot: { type: [String], required: true },
    mailingList: ref("MailingList"),
    subject: { type: String, required: true },
    template: { type: String, required: true },
    relatedEntityType: String,
    relatedEntityId: Schema.Types.ObjectId,
    sentBy: ref("User"),
    sentAt: { type: Date, required: true },
    status: { type: String, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

emailLogSchema.index({ sentBy: 1, sentAt: -1 });
emailLogSchema.index({ recipients: 1, sentAt: -1 });
emailLogSchema.index({ mailingList: 1 });

module.exports = mongoose.model("EmailLog", emailLogSchema, "emailLogs");
