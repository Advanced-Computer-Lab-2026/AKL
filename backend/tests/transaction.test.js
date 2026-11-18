jest.mock("mongoose", () => ({ startSession: jest.fn() }));
const mongoose = require("mongoose");
const transaction = require("../src/utils/transaction");

test("reports standalone MongoDB configuration errors without a nontransactional fallback", async () => {
  const endSession = jest.fn();
  mongoose.startSession.mockResolvedValue({
    withTransaction: jest
      .fn()
      .mockRejectedValue(
        Object.assign(
          new Error(
            "Transaction numbers are only allowed on a replica set member or mongos",
          ),
          { code: 20 },
        ),
      ),
    endSession,
  });
  const work = jest.fn();
  await expect(transaction(work)).rejects.toMatchObject({
    statusCode: 503,
    code: "TRANSACTIONS_UNAVAILABLE",
  });
  expect(work).not.toHaveBeenCalled();
  expect(endSession).toHaveBeenCalledTimes(1);
});
