const { Types } = require("mongoose");

jest.mock("../src/models", () => ({
  User: { findOne: jest.fn() },
  Wallet: { findOneAndUpdate: jest.fn(), updateOne: jest.fn() },
  WalletTransaction: { create: jest.fn() },
}));

/** Chainable stand-in for a Mongoose query that resolves to `result`. */
const query = (result) => {
  const q = {
    select: () => q,
    lean: () => Promise.resolve(result),
    then: (resolve, reject) => Promise.resolve(result).then(resolve, reject),
  };
  return q;
};

const money = (value) => Types.Decimal128.fromString(value);
const STUDENT_ID = "64b0000000000000000000b2";
const WALLET_ID = "64b0000000000000000000e1";

let models;
let recordTransaction;
let session;
let wallet;

beforeEach(() => {
  wallet = { _id: WALLET_ID, balance: money("100.00") };
  session = {
    withTransaction: jest.fn(async (fn) => fn()),
    endSession: jest.fn(async () => {}),
  };

  jest.isolateModules(() => {
    models = require("../src/models");
    jest.spyOn(require("mongoose"), "startSession").mockResolvedValue(session);
    ({ recordTransaction } = require("../src/services/walletTransaction.service"));
  });

  models.User.findOne.mockImplementation((filter) =>
    query(String(filter._id) === STUDENT_ID ? { _id: STUDENT_ID } : null),
  );
  models.Wallet.findOneAndUpdate.mockImplementation(() => query(wallet));
  models.Wallet.updateOne.mockResolvedValue({ acknowledged: true });
  models.WalletTransaction.create.mockImplementation(async ([doc]) => [
    { ...doc, _id: "tx1", createdAt: new Date("2026-10-09T10:00:00Z") },
  ]);
});

const record = (overrides = {}) =>
  recordTransaction({ studentId: STUDENT_ID, type: "REFUND_CREDIT", amount: "50.25", ...overrides });

describe("recordTransaction: wallet and transaction stay in sync", () => {
  test("a credit adds to the balance, and the wallet and the transaction get the same new balance", async () => {
    const result = await record({ related: { model: "REQUEST", id: "65c000000000000000000001" } });

    expect(result).toEqual({
      id: "tx1",
      type: "REFUND_CREDIT",
      amount: "50.25",
      balanceAfter: "150.25",
      date: new Date("2026-10-09T10:00:00Z"),
      related: { model: "REQUEST", id: "65c000000000000000000001" },
      balance: "150.25",
    });
    expect(models.Wallet.updateOne.mock.calls[0][1].$set.balance.toString()).toBe("150.25");
    const [[created]] = models.WalletTransaction.create.mock.calls[0];
    expect(created.amount.toString()).toBe("50.25");
    expect(created.balanceAfter.toString()).toBe("150.25");
    expect(created.wallet).toBe(WALLET_ID);
  });

  test("a debit subtracts from the balance", async () => {
    const result = await record({ type: "PAYMENT_DEBIT", amount: "30" });

    expect(result.amount).toBe("30.00");
    expect(result.balance).toBe("70.00");
    expect(models.Wallet.updateOne.mock.calls[0][1].$set.balance.toString()).toBe("70.00");
  });

  test("a debit larger than the balance is refused and nothing is written", async () => {
    await expect(record({ type: "PAYMENT_DEBIT", amount: "100.01" })).rejects.toMatchObject({
      statusCode: 409,
      code: "INSUFFICIENT_BALANCE",
    });
    expect(models.Wallet.updateOne).not.toHaveBeenCalled();
    expect(models.WalletTransaction.create).not.toHaveBeenCalled();
    expect(session.endSession).toHaveBeenCalled();
  });

  test("the first transaction creates the wallet (upsert) starting from 0", async () => {
    wallet = { _id: WALLET_ID, balance: money("0.00") };
    const result = await record({ amount: "20" });

    expect(models.Wallet.findOneAndUpdate).toHaveBeenCalledWith(
      { student: STUDENT_ID },
      { $setOnInsert: { balance: expect.anything(), currency: "EGP" } },
      { upsert: true, new: true, session },
    );
    expect(result.balance).toBe("20.00");
  });

  test("amounts are exact, with no floating-point drift", async () => {
    wallet = { _id: WALLET_ID, balance: money("0.10") };
    const result = await record({ amount: "0.20" });
    expect(result.balance).toBe("0.30");
  });

  test("every write goes through the same database transaction", async () => {
    await record();

    expect(session.withTransaction).toHaveBeenCalledTimes(1);
    expect(models.Wallet.findOneAndUpdate.mock.calls[0][2].session).toBe(session);
    expect(models.Wallet.updateOne.mock.calls[0][2]).toEqual({ session });
    expect(models.WalletTransaction.create.mock.calls[0][1]).toEqual({ session });
    expect(session.endSession).toHaveBeenCalledTimes(1);
  });
});

describe("recordTransaction: input checks", () => {
  test.each(["0", "-5", "10.555", "abc", ""])("rejects amount %p", async (amount) => {
    await expect(record({ amount })).rejects.toMatchObject({ statusCode: 400, code: "VALIDATION_ERROR" });
    expect(models.Wallet.findOneAndUpdate).not.toHaveBeenCalled();
  });

  test("rejects an unknown type", async () => {
    await expect(record({ type: "BONUS" })).rejects.toMatchObject({ statusCode: 400 });
  });

  test("rejects a bad related reference", async () => {
    await expect(record({ related: { model: "INVOICE", id: "x" } })).rejects.toMatchObject({ statusCode: 400 });
  });

  test("rejects a student who isn't an advising student", async () => {
    await expect(record({ studentId: "64b0000000000000000000ff" })).rejects.toMatchObject({
      statusCode: 404,
      code: "STUDENT_NOT_FOUND",
    });
    expect(models.Wallet.findOneAndUpdate).not.toHaveBeenCalled();
  });
});
