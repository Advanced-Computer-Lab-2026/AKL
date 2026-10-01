/**
 * @file WalletTransaction.model.js
 * @description Mongoose model for WalletTransaction entities, recording all financial movements in a student's wallet.
 */

const { mongoose, embedded, values, ref } = require("./modelUtils");

// SchemaPlan.md section 3.6: walletTransactions. This collection is append-only.
/**
 * Mongoose schema for WalletTransaction entities.
 * @type {mongoose.Schema}
 */
const walletTransactionSchema = new mongoose.Schema(
  {
    /**
     * Reference to the Wallet this transaction belongs to.
     * @type {mongoose.Types.ObjectId}
     */
    wallet: ref("Wallet", true),
    /**
     * Reference to the User (student) involved in the transaction.
     * @type {mongoose.Types.ObjectId}
     */
    student: ref("User", true),
    /**
     * Type of transaction (e.g., REFUND_CREDIT, PAYMENT_DEBIT).
     * @type {String}
     */
    type: { type: String, enum: values("WalletTxType"), required: true },
    /**
     * The amount of the transaction.
     * @type {mongoose.Schema.Types.Decimal128}
     */
    amount: { type: mongoose.Schema.Types.Decimal128, required: true },
    /**
     * The resulting balance of the wallet after the transaction.
     * @type {mongoose.Schema.Types.Decimal128}
     */
    balanceAfter: { type: mongoose.Schema.Types.Decimal128, required: true },
    /**
     * Reference to a related entity that triggered this transaction.
     * @type {embedded.RelatedEntity}
     */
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
