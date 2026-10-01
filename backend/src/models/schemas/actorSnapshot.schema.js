const { Schema, values } = require("./schemaUtils");

// SchemaPlan.md embedded type: ActorSnapshot.
module.exports = new Schema(
  {
    fullName: { type: String, required: true },
    email: { type: String, required: true },
    role: { type: String, enum: values("Role"), required: true },
  },
  { _id: false },
);
