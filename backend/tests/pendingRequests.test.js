jest.mock("../src/models", () => ({
  ExtraHoursRequest: { find: jest.fn() },
  MandatoryRemovalRequest: { find: jest.fn() },
  SlotChangeRequest: { find: jest.fn() },
}));
const { ExtraHoursRequest, MandatoryRemovalRequest, SlotChangeRequest } = require("../src/models");
const {
  PENDING_REQUEST_TYPES,
  getPendingRequestTypesByStudent,
} = require("../src/utils/pendingRequests");
beforeEach(() => {
  jest.clearAllMocks();
  MandatoryRemovalRequest.find.mockReturnValue({ select: () => ({ lean: async () => [] }) });
  SlotChangeRequest.find.mockReturnValue({ select: () => ({ lean: async () => [] }) });
});
test("advertises the dashboard request categories", () => {
  expect(PENDING_REQUEST_TYPES).toEqual([
    "MANDATORY_REMOVAL", "EXTRA_HOURS", "SLOT_CHANGE", "GROUP_SWAP",
    "GRADUATION_PLAN", "EXIT_EXAM", "FINANCIAL_REVERSAL",
  ]);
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
    $or: [{ open: true }, { decision: "PENDING" }],
  });
});
test("does not query without students or a current term", async () => {
  expect((await getPendingRequestTypesByStudent([], null)).size).toBe(0);
  expect(ExtraHoursRequest.find).not.toHaveBeenCalled();
});
