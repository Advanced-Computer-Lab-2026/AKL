const { mongoose, Schema, ref } = require("./modelUtils");

// SchemaPlan.md section 3.6: wallets.
const walletSchema = new mongoose.Schema(
  {
    student: ref("User", true),
    balance: { type: Schema.Types.Decimal128, default: 0, required: true },
    currency: { type: String, default: "EGP" },
  },
  { timestamps: true },
);

walletSchema.index({ student: 1 }, { unique: true });

module.exports = mongoose.model("Wallet", walletSchema, "wallets");
