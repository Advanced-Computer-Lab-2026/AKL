const { mongoose, Schema, embedded, ref } = require("./modelUtils");

// SchemaPlan.md section 3.1: activityLogs. This collection is append-only.
const activityLogSchema = new mongoose.Schema(
  {
    actor: ref("User"),
    actorSnapshot: { type: embedded.ActorSnapshot, required: true },
    action: { type: String, required: true },
    entityType: { type: String, required: true },
    entityId: Schema.Types.ObjectId,
    student: ref("User"),
    term: ref("AcademicTerm"),
    details: Schema.Types.Mixed,
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

activityLogSchema.index({ student: 1, term: 1, createdAt: -1 });
activityLogSchema.index({ entityType: 1, entityId: 1 });
activityLogSchema.index({ actor: 1, createdAt: -1 });

module.exports = mongoose.model(
  "ActivityLog",
  activityLogSchema,
  "activityLogs",
);
