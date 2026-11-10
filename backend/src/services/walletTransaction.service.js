/**
 * @file walletTransaction.service.js
 * @description Records a wallet transaction and updates the student's wallet
 * in the same database transaction (SchemaPlan.md section 3.6). This is the
 * one place that writes `walletTransactions` and `wallets.balance`, so the two
 * can't drift apart; the refund and payment features (Req 89) should call it.
 *
 * - The wallet is created on the student's first transaction.
 * - `balanceAfter` is computed here (balance + credit, or - debit), never
 *   supplied by the caller.
 * - A debit that would take the balance below zero is refused, and nothing
 *   is written.
 * - Money is handled in whole cents and stored as Decimal128 with 2 decimals,
 *   so no floating-point error reaches the database.
 *
 * Documents inserted directly in the database (e.g. in Compass) bypass this
 * and do NOT update the wallet.
 */

const mongoose = require("mongoose");
const { User, Wallet, WalletTransaction } = require("../models");
const { RelatedModel, Role, StudentType, WalletTxType } = require("../models/enums");
const AppError = require("../utils/AppError");

const DEFAULT_CURRENCY = "EGP";
/** A positive amount with at most 2 decimals, e.g. "150", "150.5", "150.50". */
const AMOUNT_PATTERN = /^\d+(\.\d{1,2})?$/;

const toCents = (value) => Math.round(Number(String(value)) * 100);
const fromCents = (cents) =>
  `${cents < 0 ? "-" : ""}${Math.floor(Math.abs(cents) / 100)}.${String(Math.abs(cents) % 100).padStart(2, "0")}`;
const toDecimal = (cents) => mongoose.Types.Decimal128.fromString(fromCents(cents));

const invalid = (message) => new AppError(message, 400, "VALIDATION_ERROR");

const assertValidInput = ({ studentId, type, amount, related }) => {
  if (!mongoose.isValidObjectId(studentId)) {
    throw new AppError("Invalid student ID.", 400, "INVALID_STUDENT_ID");
  }
  if (!Object.values(WalletTxType).includes(type)) {
    throw invalid(`type must be one of ${Object.values(WalletTxType).join(", ")}.`);
  }
  if (!AMOUNT_PATTERN.test(String(amount)) || toCents(amount) <= 0) {
    throw invalid("amount must be greater than 0 with at most 2 decimals, e.g. 150.00.");
  }
  if (
    related &&
    (!Object.values(RelatedModel).includes(related.model) || !mongoose.isValidObjectId(related.id))
  ) {
    throw invalid(`related must be { model: ${Object.values(RelatedModel).join(" | ")}, id: <ObjectId> }.`);
  }
};

/**
 * Records one credit or debit and updates the wallet balance, atomically.
 *
 * @param {Object} params
 * @param {import("mongoose").Types.ObjectId|string} params.studentId - An ADVISING student's user id.
 * @param {"REFUND_CREDIT"|"PAYMENT_DEBIT"} params.type
 * @param {string|number} params.amount - Greater than 0, at most 2 decimals.
 * @param {{ model: "REQUEST"|"PAYMENT", id: string }} [params.related] - What caused it.
 * @returns {Promise<{ id: string, type: string, amount: string, balanceAfter: string, date: Date, related: Object|null, balance: string }>}
 * @throws {AppError} 400 invalid input, 404 not an advising student, 409 INSUFFICIENT_BALANCE.
 */
const recordTransaction = async ({ studentId, type, amount, related, session: outerSession }) => {
  assertValidInput({ studentId, type, amount, related });

  const student = await User.findOne({
    _id: studentId,
    role: Role.STUDENT,
    "studentProfile.studentType": StudentType.ADVISING,
  })
    .select("_id")
    .lean();
  if (!student) {
    throw new AppError("Only advising students have a wallet.", 404, "STUDENT_NOT_FOUND");
  }

  const amountCents = toCents(amount);
  const session = outerSession || await mongoose.startSession();
  try {
    let result;
    // Retried automatically on a write conflict (e.g. two transactions for the
    // same wallet at once); each attempt re-reads the balance.
    const write = async () => {
      const wallet = await Wallet.findOneAndUpdate(
        { student: student._id },
        { $setOnInsert: { balance: toDecimal(0), currency: DEFAULT_CURRENCY } },
        { upsert: true, new: true, session },
      ).lean();

      const balanceCents = toCents(wallet.balance);
      const afterCents =
        type === WalletTxType.REFUND_CREDIT ? balanceCents + amountCents : balanceCents - amountCents;
      if (afterCents < 0) {
        throw new AppError(
          `Insufficient wallet balance: ${fromCents(balanceCents)} available, ${fromCents(amountCents)} needed.`,
          409,
          "INSUFFICIENT_BALANCE",
        );
      }

      await Wallet.updateOne(
        { _id: wallet._id },
        { $set: { balance: toDecimal(afterCents) } },
        { session },
      );
      const [transaction] = await WalletTransaction.create(
        [
          {
            wallet: wallet._id,
            student: student._id,
            type,
            amount: toDecimal(amountCents),
            balanceAfter: toDecimal(afterCents),
            ...(related && { related: { model: related.model, id: related.id } }),
          },
        ],
        { session },
      );

      result = {
        id: String(transaction._id),
        type,
        amount: fromCents(amountCents),
        balanceAfter: fromCents(afterCents),
        date: transaction.createdAt,
        related: related ? { model: related.model, id: String(related.id) } : null,
        balance: fromCents(afterCents),
      };
    };
    if (outerSession) await write();
    else await session.withTransaction(write);
    return result;
  } finally {
    if (!outerSession) await session.endSession();
  }
};

module.exports = { recordTransaction };
