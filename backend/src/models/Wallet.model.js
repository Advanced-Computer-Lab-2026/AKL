/**
 * @file Wallet.model.js
 * @description Mongoose model for Wallet entities, managing students' financial balances.
 */

const { mongoose, Schema, ref } = require("./modelUtils");

// SchemaPlan.md section 3.6: wallets.
/**
 * Mongoose schema for Wallet entities.
 * @type {mongoose.Schema}
 */
const walletSchema = new mongoose.Schema(
  {
    /**
     * Reference to the User (student) who owns this wallet.
     * @type {mongoose.Types.ObjectId}
     */
    student: ref("User", true),
    /**
     * Current available balance in the wallet.
     * @type {mongoose.Types.Decimal128}
     */
    balance: { type: Schema.Types.Decimal128, default: 0, required: true },
    /**
     * Currency of the wallet balance.
     * @type {String}
     */
    currency: { type: String, default: "EGP" },
  },
  { timestamps: true },
);

walletSchema.index({ student: 1 }, { unique: true });

module.exports = mongoose.model("Wallet", walletSchema, "wallets");
