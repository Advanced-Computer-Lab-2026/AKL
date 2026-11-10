// SchemaPlan.md section 7: sprint 2 extra-hours workflow.
const { mongoose, ref, values } = require("./modelUtils");
const schema = new mongoose.Schema(
  {
    student: ref("User", true),
    reference: { type: String, required: true },
    dueDate: { type: Date, required: true },
    status: {
      type: String,
      enum: values("InstallmentStatus"),
      default: "OPEN",
    },
  },
  { timestamps: true },
);
schema.index({ reference: 1 }, { unique: true });
schema.index({ student: 1, status: 1, dueDate: 1 });
module.exports = mongoose.model(
  "UniversityInstallment",
  schema,
  "universityInstallments",
);
