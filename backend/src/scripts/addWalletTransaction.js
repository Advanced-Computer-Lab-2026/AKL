/**
 * @file addWalletTransaction.js
 * @description Dev command: add a wallet transaction for a student through
 * walletTransaction.service.js, so the wallet balance updates with it (unlike
 * inserting in Compass). Same safety rule as the seed: refuses to run in
 * production or against a database whose name doesn't contain "test".
 *
 * Usage (from backend/):
 *   npm run wallet:add -- --email youssef.ali@student.guc.edu.eg --type REFUND_CREDIT --amount 150.00
 *   npm run wallet:add -- --email youssef.ali@student.guc.edu.eg --type PAYMENT_DEBIT --amount 40 --related PAYMENT
 *
 * --type     REFUND_CREDIT (adds money) or PAYMENT_DEBIT (takes money)
 * --amount   greater than 0, at most 2 decimals
 * --related  optional: REQUEST or PAYMENT (a placeholder id is generated, since
 *            those collections don't exist yet), or pass --related-id <ObjectId>
 */

const mongoose = require("mongoose");
const env = require("../config/env");
const connectDB = require("../config/db");
const { User } = require("../models");
const { recordTransaction } = require("../services/walletTransaction.service");

const REQUIRED_DB_NAME_PART = "test";

const readArgs = (argv) => {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i].startsWith("--")) {
      args[argv[i].slice(2)] = argv[i + 1];
      i += 1;
    }
  }
  return args;
};

const main = async () => {
  const args = readArgs(process.argv.slice(2));
  if (!args.email || !args.type || !args.amount) {
    throw new Error(
      "Usage: npm run wallet:add -- --email <student email> --type REFUND_CREDIT|PAYMENT_DEBIT --amount <e.g. 150.00> [--related REQUEST|PAYMENT] [--related-id <ObjectId>]",
    );
  }
  if (env.nodeEnv === "production") throw new Error("Refusing to run: NODE_ENV is production.");

  await connectDB();
  const dbName = mongoose.connection.name;
  if (!dbName.toLowerCase().includes(REQUIRED_DB_NAME_PART)) {
    throw new Error(`Refusing to write to database "${dbName}" (its name must contain "${REQUIRED_DB_NAME_PART}").`);
  }

  const student = await User.findOne({ email: args.email.toLowerCase() }).select("_id fullName").lean();
  if (!student) throw new Error(`No user with email ${args.email}.`);

  const related = args.related
    ? { model: args.related.toUpperCase(), id: args["related-id"] ?? new mongoose.Types.ObjectId() }
    : undefined;

  const result = await recordTransaction({
    studentId: student._id,
    type: args.type.toUpperCase(),
    amount: args.amount,
    related,
  });

  console.log(
    `${student.fullName}: ${result.type} ${result.amount} EGP -> wallet balance is now ${result.balance} EGP (transaction ${result.id}).`,
  );
};

main()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
