/**
 * @file relatedEntity.schema.js
 * @description Embedded schema for RelatedEntity, providing a polymorphic reference to other system entities.
 */

const { Schema, values } = require("./schemaUtils");

// SchemaPlan.md embedded type: RelatedEntity.
/**
 * Mongoose schema for RelatedEntity.
 * @type {mongoose.Schema}
 */
module.exports = new Schema(
  {
    /**
     * The model type of the related entity (e.g., "REQUEST", "PAYMENT").
     * @type {String}
     */
    model: { type: String, enum: values("RelatedModel"), required: true },
    /**
     * The ID of the related entity.
     * @type {mongoose.Schema.Types.ObjectId}
     */
    id: { type: Schema.Types.ObjectId, required: true },
  },
  { _id: false },
);
