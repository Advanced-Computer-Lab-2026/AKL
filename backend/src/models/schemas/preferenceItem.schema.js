const { Schema, values, ref } = require("./schemaUtils");

// SchemaPlan.md embedded type: PreferenceItem.
module.exports = new Schema(
  {
    kind: { type: String, enum: values("PreferenceKind"), required: true },
    priority: { type: Number, required: true, min: 1 },
    day: { type: String, enum: values("Day") },
    startTime: String,
    endTime: String,
    course: ref("Course"),
    slotType: { type: String, enum: values("SlotType") },
    groupNumber: Number,
  },
  { _id: false },
);
