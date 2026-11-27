const { formatStudyGroup, resolveStudyGroup } = require("../src/utils/studyGroup");

describe("formatStudyGroup", () => {
  test("joins the group and the tutorial", () => {
    expect(formatStudyGroup({ groupNumber: 1, tutorial: "3" })).toBe("Group 1 · Tutorial 3");
  });

  test("uses whichever one the schedule has", () => {
    expect(formatStudyGroup({ groupNumber: 2, tutorial: null })).toBe("Group 2");
    expect(formatStudyGroup({ groupNumber: null, tutorial: "T4" })).toBe("Tutorial T4");
  });

  test("is null for a schedule with no group", () => {
    expect(formatStudyGroup({ groupNumber: null, tutorial: null })).toBeNull();
    expect(formatStudyGroup()).toBeNull();
  });
});

describe("resolveStudyGroup", () => {
  test("prefers the schedule's group over the stored study group", () => {
    expect(resolveStudyGroup({ groupNumber: 1, tutorial: "1" }, "T5")).toBe("Group 1 · Tutorial 1");
  });

  test("falls back to the stored study group without a schedule group", () => {
    expect(resolveStudyGroup(null, "T5")).toBe("T5");
    expect(resolveStudyGroup({ groupNumber: null, tutorial: null }, "T5")).toBe("T5");
  });
});
