const jwt = require("jsonwebtoken");
const request = require("supertest");
const { Types } = require("mongoose");

jest.mock("../src/models", () => ({
  User: { findById: jest.fn() },
  Wallet: { findOne: jest.fn() },
  WalletTransaction: { find: jest.fn(), findOne: jest.fn(), countDocuments: jest.fn() },
}));

/** Chainable stand-in for a Mongoose query that resolves to `result`. */
const query = (result, calls = {}) => {
  const q = {
    select: () => q,
    sort: (arg) => { calls.sort = arg; return q; },
    skip: (arg) => { calls.skip = arg; return q; },
    limit: (arg) => { calls.limit = arg; return q; },
    lean: () => Promise.resolve(result),
    then: (resolve, reject) => Promise.resolve(result).then(resolve, reject),
  };
  return q;
};

const money = (value) => Types.Decimal128.fromString(value);

const user = (id, role, studentType) => ({
  _id: id,
  fullName: "Test",
  email: `${id}@x.test`,
  role,
  isActive: true,
  ...(studentType && { studentProfile: { studentType } }),
});
const youssef = user("64b0000000000000000000b2", "STUDENT", "ADVISING");
const laila = user("64b0000000000000000000b3", "STUDENT", "ADVISING");
const sara = user("64b0000000000000000000b1", "STUDENT", "NORMAL");
const advisor = user("64b0000000000000000000a1", "ADVISOR");
const coordinator = user("64b0000000000000000000c1", "COORDINATOR");
const admin = user("64b0000000000000000000d1", "ADMINISTRATOR");

const WALLETS = {
  [youssef._id]: { balance: money("150.50"), currency: "EGP", updatedAt: new Date("2026-09-10T00:00:00Z") },
};

const TRANSACTIONS = [
  {
    _id: "tx2",
    student: youssef._id,
    type: "PAYMENT_DEBIT",
    amount: money("49.50"),
    balanceAfter: money("150.50"),
    related: { model: "PAYMENT", id: new Types.ObjectId("65c000000000000000000002") },
    createdAt: new Date("2026-09-10T00:00:00Z"),
  },
  {
    _id: "tx1",
    student: youssef._id,
    type: "REFUND_CREDIT",
    amount: money("200.00"),
    balanceAfter: money("200.00"),
    related: { model: "REQUEST", id: new Types.ObjectId("65c000000000000000000001") },
    createdAt: new Date("2026-09-01T00:00:00Z"),
  },
];

let app;
let models;
let findCalls;

beforeEach(() => {
  findCalls = {};
  jest.isolateModules(() => {
    models = require("../src/models");
    app = require("../src/app");
  });

  const users = [youssef, laila, sara, advisor, coordinator, admin];
  models.User.findById.mockImplementation((id) => query(users.find((u) => u._id === String(id)) ?? null));
  models.Wallet.findOne.mockImplementation((filter) => query(WALLETS[String(filter.student)] ?? null));
  models.WalletTransaction.countDocuments.mockImplementation((filter) =>
    Promise.resolve(TRANSACTIONS.filter((t) => t.student === String(filter.student)).length),
  );
  models.WalletTransaction.find.mockImplementation((filter) =>
    query(TRANSACTIONS.filter((t) => t.student === String(filter.student)), findCalls),
  );
  // Behaves like findOne(...).sort({ createdAt: -1 }): the student's latest transaction.
  models.WalletTransaction.findOne.mockImplementation((filter) =>
    query(
      TRANSACTIONS.filter((t) => t.student === String(filter.student))
        .sort((a, b) => b.createdAt - a.createdAt)[0] ?? null,
    ),
  );
});

const as = (who, path) =>
  request(app)
    .get(path)
    .set("Authorization", `Bearer ${jwt.sign({ sub: who._id, role: who.role }, process.env.JWT_SECRET)}`);

describe("wallet: access", () => {
  test.each(["/api/students/me/wallet", "/api/students/me/wallet/transactions"])(
    "%s rejects a request without a token with 401",
    async (path) => {
      expect((await request(app).get(path)).status).toBe(401);
    },
  );

  test.each([
    ["a normal student", sara],
    ["an advisor", advisor],
    ["a coordinator", coordinator],
    ["an administrator", admin],
  ])("%s gets 403 on both routes", async (_label, who) => {
    expect((await as(who, "/api/students/me/wallet")).status).toBe(403);
    expect((await as(who, "/api/students/me/wallet/transactions")).status).toBe(403);
    expect(models.Wallet.findOne).not.toHaveBeenCalled();
    expect(models.WalletTransaction.find).not.toHaveBeenCalled();
  });

  test("there is no route to read another student's wallet", async () => {
    const res = await as(youssef, `/api/students/${laila._id}/wallet`);
    expect(res.status).toBe(404);
  });

  test("the wallet is always looked up for the logged-in student", async () => {
    await as(laila, "/api/students/me/wallet");
    await as(laila, "/api/students/me/wallet/transactions");

    expect(models.Wallet.findOne).toHaveBeenCalledWith({ student: laila._id });
    expect(models.WalletTransaction.find).toHaveBeenCalledWith({ student: laila._id });
  });
});

describe("GET /api/students/me/wallet", () => {
  test("returns the balance as an exact string, with currency and last update", async () => {
    const res = await as(youssef, "/api/students/me/wallet");

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      success: true,
      data: { balance: "150.50", currency: "EGP", updatedAt: "2026-09-10T00:00:00.000Z" },
    });
  });

  test("a student with no wallet yet has a zero balance, not an error", async () => {
    const res = await as(laila, "/api/students/me/wallet");

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ balance: "0", currency: "EGP", updatedAt: null });
  });

  test("the balance is the latest transaction's balance after, even if the stored balance is stale", async () => {
    models.Wallet.findOne.mockImplementation(() =>
      query({ balance: money("999.00"), currency: "EGP", updatedAt: new Date("2026-08-01T00:00:00Z") }),
    );

    const res = await as(youssef, "/api/students/me/wallet");

    // tx2 (2026-09-10) is newer than tx1 (2026-09-01), so its balanceAfter wins.
    expect(res.body.data).toEqual({ balance: "150.50", currency: "EGP", updatedAt: "2026-09-10T00:00:00.000Z" });
  });

  test("a wallet with no transactions shows its stored balance", async () => {
    models.Wallet.findOne.mockImplementation(() =>
      query({ balance: money("80.00"), currency: "EGP", updatedAt: new Date("2026-09-20T00:00:00Z") }),
    );

    const res = await as(laila, "/api/students/me/wallet");

    expect(res.body.data).toEqual({ balance: "80.00", currency: "EGP", updatedAt: "2026-09-20T00:00:00.000Z" });
  });

  test("transactions without a wallet document still give the right balance", async () => {
    models.Wallet.findOne.mockImplementation(() => query(null));

    const res = await as(youssef, "/api/students/me/wallet");

    expect(res.body.data).toEqual({ balance: "150.50", currency: "EGP", updatedAt: "2026-09-10T00:00:00.000Z" });
  });

  test("the balance matches the newest entry of the transaction history", async () => {
    const [balance, history] = await Promise.all([
      as(youssef, "/api/students/me/wallet"),
      as(youssef, "/api/students/me/wallet/transactions"),
    ]);

    expect(balance.body.data.balance).toBe(history.body.data[0].balanceAfter);
  });
});

describe("GET /api/students/me/wallet/transactions", () => {
  test("lists credits and debits newest first with amount, date, related item and resulting balance", async () => {
    const res = await as(youssef, "/api/students/me/wallet/transactions");

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      success: true,
      data: [
        {
          id: "tx2",
          type: "PAYMENT_DEBIT",
          amount: "49.50",
          balanceAfter: "150.50",
          date: "2026-09-10T00:00:00.000Z",
          related: { model: "PAYMENT", id: "65c000000000000000000002" },
        },
        {
          id: "tx1",
          type: "REFUND_CREDIT",
          amount: "200.00",
          balanceAfter: "200.00",
          date: "2026-09-01T00:00:00.000Z",
          related: { model: "REQUEST", id: "65c000000000000000000001" },
        },
      ],
      meta: { page: 1, limit: 20, total: 2 },
    });
    expect(findCalls.sort).toEqual({ createdAt: -1, _id: -1 });
  });

  test("paginates with page and limit, capping limit at 100", async () => {
    const res = await as(youssef, "/api/students/me/wallet/transactions?page=3&limit=500");

    expect(res.body.meta).toEqual({ page: 3, limit: 100, total: 2 });
    expect(findCalls.skip).toBe(200);
    expect(findCalls.limit).toBe(100);
  });

  test("a transaction without a related item has related: null", async () => {
    models.WalletTransaction.find.mockImplementation(() =>
      query([{ ...TRANSACTIONS[1], related: undefined }]),
    );
    const res = await as(youssef, "/api/students/me/wallet/transactions");

    expect(res.body.data[0].related).toBeNull();
  });

  test("a student with no transactions gets an empty list", async () => {
    const res = await as(laila, "/api/students/me/wallet/transactions");

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);
    expect(res.body.meta.total).toBe(0);
  });
});
