jest.mock("../src/models", () => ({ ExtraHoursRequest: { find: jest.fn() } }));
const { ExtraHoursRequest } = require("../src/models");
const {
  PENDING_REQUEST_TYPES,
  getPendingRequestTypesByStudent,
} = require("../src/utils/pendingRequests");
beforeEach(() => jest.clearAllMocks());
test("advertises the implemented extra-hours request type", () => {
  expect(PENDING_REQUEST_TYPES).toEqual(["EXTRA_HOURS"]);
  expect(Object.isFrozen(PENDING_REQUEST_TYPES)).toBe(true);
});
test("groups unresolved requests without duplicate types", async () => {
  ExtraHoursRequest.find.mockReturnValue({
    select: () => ({
      lean: async () => [
        { student: "s1" },
        { student: "s1" },
        { student: "s2" },
      ],
    }),
  });
  const result = await getPendingRequestTypesByStudent(["s1", "s2", "s3"], {
    _id: "t1",
  });
  expect(result.get("s1")).toEqual(["EXTRA_HOURS"]);
  expect(result.has("s3")).toBe(false);
  expect(ExtraHoursRequest.find).toHaveBeenCalledWith({
    student: { $in: ["s1", "s2", "s3"] },
    term: "t1",
    open: true,
  });
});
test("does not query without students or a current term", async () => {
  expect((await getPendingRequestTypesByStudent([], null)).size).toBe(0);
  expect(ExtraHoursRequest.find).not.toHaveBeenCalled();
});
