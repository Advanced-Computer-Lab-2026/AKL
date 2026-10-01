const { mongoose, embedded, values, ref } = require("./modelUtils");

// SchemaPlan.md section 3.6: walletTransactions. This collection is append-only.
const walletTransactionSchema = new mongoose.Schema(
  {
    wallet: ref("Wallet", true),
    student: ref("User", true),
    type: { type: String, enum: values("WalletTxType"), required: true },
    amount: { type: mongoose.Schema.Types.Decimal128, required: true },
    balanceAfter: { type: mongoose.Schema.Types.Decimal128, required: true },
    related: embedded.RelatedEntity,
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

walletTransactionSchema.index({ student: 1, createdAt: -1 });
walletTransactionSchema.index({ wallet: 1, createdAt: -1 });

module.exports = mongoose.model(
  "WalletTransaction",
  walletTransactionSchema,
  "walletTransactions",
);
