/**
 * @file wallet.controller.js
 * @description HTTP handlers for the logged-in ADVISING student's own wallet
 * (Req 46). The student always comes from the JWT; no student id is accepted
 * from the client, so a student can never read another student's wallet.
 */

const asyncHandler = require("../utils/asyncHandler");
const AppError = require("../utils/AppError");
const { StudentType } = require("../models/enums");
const { getWalletBalance, getWalletTransactions } = require("../services/wallet.service");

/** Only ADVISING students have a wallet (SchemaPlan.md section 3.6). */
const assertAdvisingStudent = (user) => {
  if (user.studentProfile?.studentType !== StudentType.ADVISING) {
    throw new AppError(
      "The wallet is only available to advising students.",
      403,
      "FORBIDDEN",
    );
  }
};

/** GET /api/students/me/wallet */
const getMyWallet = asyncHandler(async (req, res) => {
  assertAdvisingStudent(req.user);
  res.json({ success: true, data: await getWalletBalance(req.user._id) });
});

/** GET /api/students/me/wallet/transactions?page=&limit= */
const getMyWalletTransactions = asyncHandler(async (req, res) => {
  assertAdvisingStudent(req.user);
  res.json({ success: true, ...(await getWalletTransactions(req.user._id, req.query)) });
});

module.exports = { getMyWallet, getMyWalletTransactions };
