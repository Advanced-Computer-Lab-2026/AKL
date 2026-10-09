/**
 * @file wallet.service.js
 * @description Req 46: an ADVISING student's own wallet balance and wallet
 * transaction history (SchemaPlan.md section 3.6, decision log row 46).
 * Read-only: nothing here creates a wallet or a transaction (refunds and
 * payments that write them arrive with Req 89).
 *
 * Money is Decimal128 in the database and is returned as a string (e.g.
 * "150.00") so no precision is lost on the way to the client.
 */

const { Wallet, WalletTransaction } = require("../models");
const { DEFAULT_LIMIT, DEFAULT_PAGE, MAX_LIMIT } = require("../config/constants");

/** Currency used when the student has no wallet yet (the Wallet model's default). */
const DEFAULT_CURRENCY = "EGP";

const parsePositiveInteger = (value, fallback, maximum) => {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isInteger(parsed) || parsed < 1) return fallback;
  return maximum ? Math.min(parsed, maximum) : parsed;
};

/** Decimal128 (or anything with toString) -> string; null stays null. */
const toMoney = (value) => (value === undefined || value === null ? null : value.toString());

/**
 * The student's balance: the "balance after" of their latest transaction, so
 * the balance always matches the history shown below it (same order as
 * getWalletTransactions: newest createdAt first). With no transactions it is
 * the wallet's stored balance, and a student with no wallet at all has a zero
 * balance, not an error. `updatedAt` is when the balance last changed.
 *
 * @param {import("mongoose").Types.ObjectId|string} studentId - From the JWT, never from the request.
 * @returns {Promise<{ balance: string, currency: string, updatedAt: Date|null }>}
 */
const getWalletBalance = async (studentId) => {
  const [wallet, latest] = await Promise.all([
    Wallet.findOne({ student: studentId }).select("balance currency updatedAt").lean(),
    WalletTransaction.findOne({ student: studentId })
      .sort({ createdAt: -1, _id: -1 })
      .select("balanceAfter createdAt")
      .lean(),
  ]);

  if (!wallet && !latest) {
    return { balance: "0", currency: DEFAULT_CURRENCY, updatedAt: null };
  }

  return {
    balance: latest ? toMoney(latest.balanceAfter) : toMoney(wallet.balance),
    currency: wallet?.currency ?? DEFAULT_CURRENCY,
    updatedAt: latest ? latest.createdAt : (wallet.updatedAt ?? null),
  };
};

/**
 * The student's wallet transactions, newest first, paginated.
 * `related` is the request or payment that caused the transaction, as a
 * `{ model, id }` pointer: those collections arrive in later sprints, so it
 * isn't expanded yet.
 *
 * @param {import("mongoose").Types.ObjectId|string} studentId - From the JWT, never from the request.
 * @param {{ page?: string, limit?: string }} [query] - Raw query string values.
 * @returns {Promise<{ data: Array<Object>, meta: { page: number, limit: number, total: number } }>}
 */
const getWalletTransactions = async (studentId, query = {}) => {
  const page = parsePositiveInteger(query.page, DEFAULT_PAGE);
  const limit = parsePositiveInteger(query.limit, DEFAULT_LIMIT, MAX_LIMIT);
  const filter = { student: studentId };

  const [total, transactions] = await Promise.all([
    WalletTransaction.countDocuments(filter),
    WalletTransaction.find(filter)
      .select("type amount balanceAfter related createdAt")
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
  ]);

  return {
    data: transactions.map((transaction) => ({
      id: String(transaction._id),
      type: transaction.type,
      amount: toMoney(transaction.amount),
      balanceAfter: toMoney(transaction.balanceAfter),
      date: transaction.createdAt,
      related: transaction.related
        ? { model: transaction.related.model, id: String(transaction.related.id) }
        : null,
    })),
    meta: { page, limit, total },
  };
};

module.exports = { getWalletBalance, getWalletTransactions };
