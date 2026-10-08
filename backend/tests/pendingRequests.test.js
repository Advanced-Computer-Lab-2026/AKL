const {
  PENDING_REQUEST_TYPES,
  getPendingRequestTypesByStudent,
} = require("../src/utils/pendingRequests");

// The requests collection doesn't exist yet (a later sprint), so nothing is invented.
describe("pending requests placeholder", () => {
  test("no request types exist yet", () => {
    expect(PENDING_REQUEST_TYPES).toEqual([]);
    expect(Object.isFrozen(PENDING_REQUEST_TYPES)).toBe(true);
  });

  test("no student has a pending request, and nothing is read from the database", async () => {
    const result = await getPendingRequestTypesByStudent(["s1", "s2"], { _id: "t1" });

    expect(result).toBeInstanceOf(Map);
    expect(result.size).toBe(0);
  });

  test("works with no current term", async () => {
    expect((await getPendingRequestTypesByStudent([], null)).size).toBe(0);
  });
});
