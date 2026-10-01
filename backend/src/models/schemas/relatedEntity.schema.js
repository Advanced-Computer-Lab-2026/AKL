const { Schema, values } = require("./schemaUtils");

// SchemaPlan.md embedded type: RelatedEntity.
module.exports = new Schema(
  {
    model: { type: String, enum: values("RelatedModel"), required: true },
    id: { type: Schema.Types.ObjectId, required: true },
  },
  { _id: false },
);
