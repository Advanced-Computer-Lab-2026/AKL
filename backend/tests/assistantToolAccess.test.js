const {
  canRoleUseBackendTool,
  canViewUserRecords,
} = require("../src/services/assistantToolAccess");
const {
  executeBackendToolCall,
  getToolsForUser,
} = require("../src/services/assistantAgent.service");

const BACKEND_TOOLS = [
  "get_user_overview",
  "query_database",
  "aggregate_database",
  "mutate_database",
  "manage_user_account",
  "manage_academic_or_financial_request",
  "send_user_notification",
];

/** The backend tools each role should be offered and allowed to run. */
const EXPECTED = {
  STUDENT: ["get_user_overview"],
  ADVISOR: ["get_user_overview"],
  COORDINATOR: [
    "get_user_overview",
    "query_database",
    "aggregate_database",
    "manage_academic_or_financial_request",
    "send_user_notification",
  ],
  ADMINISTRATOR: BACKEND_TOOLS,
};

const advisorId = "64b0000000000000000000a1";
const otherAdvisorId = "64b0000000000000000000a2";
const student = (id, advisorHistory = []) => ({
  _id: id,
  role: "STUDENT",
  studentProfile: { advisorHistory },
});

describe("assistant backend tools by role", () => {
  test.each(Object.entries(EXPECTED))("%s may run exactly its tools", (role, allowed) => {
    for (const tool of BACKEND_TOOLS) {
      expect([tool, canRoleUseBackendTool(role, tool)]).toEqual([tool, allowed.includes(tool)]);
    }
  });

  test.each(Object.entries(EXPECTED))("Gemini is only offered %s's backend tools", (role, allowed) => {
    const offered = getToolsForUser({ role }).map((t) => t.name);
    expect(offered.filter((name) => BACKEND_TOOLS.includes(name)).sort()).toEqual([...allowed].sort());
    // Browser-side tools stay available to everyone.
    expect(offered).toEqual(expect.arrayContaining(["navigate_to_page", "change_theme"]));
  });

  test("refuses unknown tools and missing roles", () => {
    expect(canRoleUseBackendTool("ADMINISTRATOR", "drop_everything")).toBe(false);
    expect(canRoleUseBackendTool(undefined, "get_user_overview")).toBe(false);
    expect(canRoleUseBackendTool("ADMINISTRATOR", "toString")).toBe(false);
  });

  test.each([
    ["STUDENT", "mutate_database"],
    ["STUDENT", "query_database"],
    ["STUDENT", "manage_academic_or_financial_request"],
    ["ADVISOR", "manage_user_account"],
    ["COORDINATOR", "mutate_database"],
  ])("a %s calling %s is refused before anything runs", async (role, tool) => {
    const result = await executeBackendToolCall(tool, {}, { _id: "u1", role });
    expect(result).toMatchObject({ denied: true });
    expect(result.mutated).toBeUndefined();
  });
});

describe("whose records a user may look up", () => {
  test("everyone may see their own records", () => {
    for (const role of Object.keys(EXPECTED)) {
      expect(canViewUserRecords({ _id: "x1", role }, { _id: "x1", role })).toBe(true);
    }
  });

  test("a student may not see another student", () => {
    expect(canViewUserRecords({ _id: "s1", role: "STUDENT" }, student("s2"))).toBe(false);
  });

  test("an advisor sees only students currently assigned to them", () => {
    const advisor = { _id: advisorId, role: "ADVISOR" };
    expect(canViewUserRecords(advisor, student("s1", [{ advisor: advisorId }]))).toBe(true);
    // Populated advisor references work too.
    expect(canViewUserRecords(advisor, student("s2", [{ advisor: { _id: advisorId } }]))).toBe(true);
    expect(canViewUserRecords(advisor, student("s3", [{ advisor: advisorId, endedAt: new Date() }]))).toBe(false);
    expect(canViewUserRecords(advisor, student("s4", [{ advisor: otherAdvisorId }]))).toBe(false);
    expect(canViewUserRecords(advisor, { _id: "c1", role: "COORDINATOR" })).toBe(false);
  });

  test.each(["COORDINATOR", "ADMINISTRATOR"])("a %s may see anyone", (role) => {
    expect(canViewUserRecords({ _id: "c1", role }, student("s1"))).toBe(true);
  });
});
