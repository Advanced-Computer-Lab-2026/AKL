const { mongoose, values, ref } = require("./modelUtils");

// SchemaPlan.md section 3.3: slotGroups.
const slotGroupSchema = new mongoose.Schema(
  {
    offering: ref("CourseOffering", true),
    term: ref("AcademicTerm", true),
    type: { type: String, enum: values("SlotType"), required: true },
    groupNumber: { type: Number, required: true },
    day: { type: String, enum: values("Day"), required: true },
    startTime: { type: String, required: true, match: /^\d{2}:\d{2}$/ },
    endTime: { type: String, required: true, match: /^\d{2}:\d{2}$/ },
    room: { type: String, required: true },
    maxCapacity: { type: Number, required: true, min: 1 },
    assignedCount: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true },
);

slotGroupSchema.virtual("remainingCapacity").get(function remainingCapacity() {
  return this.maxCapacity - this.assignedCount;
});
slotGroupSchema.set("toJSON", { virtuals: true });
slotGroupSchema.set("toObject", { virtuals: true });
slotGroupSchema.index(
  { offering: 1, type: 1, groupNumber: 1 },
  { unique: true },
);
slotGroupSchema.index({ term: 1, room: 1, day: 1, startTime: 1 });
slotGroupSchema.index({ offering: 1 });

module.exports = mongoose.model("SlotGroup", slotGroupSchema, "slotGroups");
