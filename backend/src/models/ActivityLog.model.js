/**
 * @file ActivityLog.model.js
 * @description Mongoose model for ActivityLog entities, providing an append-only audit trail of all significant system actions.
 */

const { mongoose, Schema, embedded, ref } = require("./modelUtils");

// SchemaPlan.md section 3.1: activityLogs. This collection is append-only.
/**
 * Mongoose schema for ActivityLog entities.
 * @type {mongoose.Schema}
 */
const activityLogSchema = new mongoose.Schema(
  {
    /**
     * Reference to the User who performed the action.
     * @type {mongoose.Types.ObjectId}
     */
    actor: ref("User"),
    /**
     * Snapshot of the actor's identity and role at the time of the action.
     * @type {embedded.ActorSnapshot}
     */
    actorSnapshot: { type: embedded.ActorSnapshot, required: true },
    /**
     * Description of the action performed (e.g., "UPDATE_SCHEDULE").
     * @type {String}
     */
    action: { type: String, required: true },
    /**
     * Type of the entity being acted upon (e.g., "Schedule").
     * @type {String}
     */
    entityType: { type: String, required: true },
    /**
     * ID of the entity being acted upon.
     * @type {mongoose.Schema.Types.ObjectId}
     */
    entityId: Schema.Types.ObjectId,
    /**
     * Reference to the student associated with this action.
     * @type {mongoose.Types.ObjectId}
     */
    student: ref("User"),
    /**
     * Reference to the AcademicTerm associated with this action.
     * @type {mongoose.Types.ObjectId}
     */
    term: ref("AcademicTerm"),
    /**
     * Additional context or data related to the action.
     * @type {mongoose.Schema.Types.Mixed}
     */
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
