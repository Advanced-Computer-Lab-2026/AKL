const { Schema, values } = require("./schemaUtils");

// SchemaPlan.md embedded type: EligibleGroup.
module.exports = new Schema(
  {
    major: { type: String, enum: values("Major"), required: true },
    semester: { type: Number, required: true, min: 1, max: 10 },
  },
  { _id: false },
);
