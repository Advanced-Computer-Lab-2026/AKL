/**
 * SchemaPlan.md section 7.1: one shared collection for student requests (40-42)
 * and staff review (43-48). Retain the existing student API's field names while
 * synchronizing them with the staff API's names, including older saved records.
 */
const { mongoose, ref, values } = require("./modelUtils");
const schema = new mongoose.Schema(
  {
    student: ref("User", true),
    term: ref("AcademicTerm", true),
    schedule: ref("Schedule", true),
    course: ref("Course", true),
    offering: ref("CourseOffering", true),
    slotType: { type: String, enum: values("SlotType"), required: true },
    componentType: { type: String, enum: values("SlotType") },
    slotField: String,
    currentSlot: ref("SlotGroup", true),
    /** The slot the student would like instead (optional; staff still choose the replacement). */
    requestedSlot: ref("SlotGroup"),
    note: { type: String, trim: true, maxlength: 2000 },
    preferenceNote: { type: String, trim: true, maxlength: 2000 },
    status: { type: String, enum: values("SlotChangeStatus"), required: true, default: "PENDING" },
    statusUpdatedAt: { type: Date, required: true, default: Date.now },
    replacementSlot: ref("SlotGroup"),
    responseNote: { type: String, trim: true, maxlength: 2000 },
    response: { type: String, trim: true, maxlength: 2000 },
    decidedBy: ref("User"),
    respondedBy: ref("User"),
    decidedAt: Date,
    respondedAt: Date,
  },
  { timestamps: true },
);

const pairs = [
  ["slotType", "componentType"], ["note", "preferenceNote"],
  ["responseNote", "response"], ["decidedBy", "respondedBy"], ["decidedAt", "respondedAt"],
];
function synchronize(document, changes) {
  for (const [canonical, studentField] of pairs) {
    if (changes && document.isModified(canonical)) document.set(studentField, document.get(canonical));
    else if (changes && document.isModified(studentField)) document.set(canonical, document.get(studentField));
    else if (document.get(canonical) == null) document.set(canonical, document.get(studentField));
    else if (document.get(studentField) == null) document.set(studentField, document.get(canonical));
  }
}
schema.post("init", document => synchronize(document, false));
schema.pre("validate", function () {
  synchronize(this, true);
  if (this.isModified("status")) this.statusUpdatedAt = new Date();
});
// Keep both public API shapes consistent when an update bypasses document.save().
schema.pre(["updateOne", "updateMany", "findOneAndUpdate"], function () {
  const update = this.getUpdate();
  if (!update || Array.isArray(update)) return;
  for (const fields of [update, update.$set, update.$unset]) {
    if (!fields) continue;
    for (const [canonical, studentField] of pairs) {
      if (Object.hasOwn(fields, canonical)) fields[studentField] = fields[canonical];
      else if (Object.hasOwn(fields, studentField)) fields[canonical] = fields[studentField];
    }
  }
  if (Object.hasOwn(update.$set ?? update, "status")) {
    update.$set ??= {};
    update.$set.statusUpdatedAt = new Date();
  }
});
schema.index({ term: 1, status: 1, createdAt: -1 });
schema.index({ student: 1, term: 1, createdAt: -1 });
schema.index({ schedule: 1, status: 1 });
schema.index({ schedule: 1, currentSlot: 1 }, { unique: true, partialFilterExpression: { status: "PENDING" } });
module.exports = mongoose.model("SlotChangeRequest", schema, "slotChangeRequests");
