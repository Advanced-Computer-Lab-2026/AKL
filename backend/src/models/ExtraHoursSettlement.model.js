// SchemaPlan.md section 7: sprint 2 extra-hours workflow.
const { mongoose, ref, values } = require("./modelUtils");
const schema = new mongoose.Schema(
  {
    request: ref("ExtraHoursRequest", true),
    student: ref("User", true),
    method: { type: String, enum: values("SettlementOption"), required: true },
    status: { type: String, enum: values("SettlementStatus"), required: true },
    amountCents: { type: Number, required: true, min: 1 },
    reference: { type: String, required: true },
    installment: ref("UniversityInstallment"),
    installmentReference: String,
    dueDate: Date,
    walletTransaction: ref("WalletTransaction"),
    settledAt: Date,
    reversedAt: Date,
  },
  { timestamps: true },
);
schema.index({ request: 1 }, { unique: true });
schema.index({ reference: 1 }, { unique: true });
schema.index({ student: 1, createdAt: -1 });
module.exports = mongoose.model(
  "ExtraHoursSettlement",
  schema,
  "extraHoursSettlements",
);
