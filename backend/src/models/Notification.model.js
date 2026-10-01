const { mongoose, embedded, ref, timestamps } = require("./modelUtils");

// SchemaPlan.md section 3.1: notifications.
const notificationSchema = new mongoose.Schema(
  {
    recipient: ref("User", true),
    type: { type: String, required: true },
    title: { type: String, required: true },
    message: { type: String, required: true },
    related: embedded.RelatedEntity,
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
