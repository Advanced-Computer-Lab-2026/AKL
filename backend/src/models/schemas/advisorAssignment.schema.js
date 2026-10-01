const { Schema, ref } = require("./schemaUtils");

// SchemaPlan.md embedded type: AdvisorAssignment.
module.exports = new Schema(
  {
    advisor: ref("User", true),
    assignedAt: { type: Date, required: true },
    assignedBy: ref("User", true),
    endedAt: Date,
    endedBy: ref("User"),
  },
  { _id: false },
);
