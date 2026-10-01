const { Schema, values, ref } = require("./schemaUtils");

// SchemaPlan.md embedded type: AdvisorProfile.
module.exports = new Schema(
  {
    advisingStatus: {
      type: String,
      enum: values("AdvisingStatus"),
      default: "ACTIVE",
      required: true,
    },
    addedAt: { type: Date, required: true },
    addedBy: ref("User", true),
    removedAt: Date,
    removedBy: ref("User"),
  },
  { _id: false },
);
