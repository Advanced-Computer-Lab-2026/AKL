const { Role } = require("../src/models/enums");
const { assertAssignedAdvisor, isAssignedAdvisor } = require("../src/services/extraHoursRules.service");

const ID = (n) => `64b00000000000000000000${n}`;
const ASSIGNED_ADVISOR = { _id: ID(1), role: Role.ADVISOR };
const OTHER_ADVISOR = { _id: ID(2), role: Role.ADVISOR };
const COORDINATOR = { _id: ID(3), role: Role.COORDINATOR };

const studentWithAdvisor = (advisorHistory) => ({
  _id: ID(9),
  studentProfile: { advisorHistory },
});

describe("assigned-advisor authorization for student mutations", () => {
  test("allows coordinators regardless of advisor assignment", () => {
    const student = studentWithAdvisor([]);
    expect(isAssignedAdvisor(COORDINATOR, student)).toBe(true);
    expect(() => assertAssignedAdvisor(COORDINATOR, student)).not.toThrow();
  });

  test("allows the advisor currently assigned to the student", () => {
    const student = studentWithAdvisor([{ advisor: ID(1), endedAt: null }]);
    expect(isAssignedAdvisor(ASSIGNED_ADVISOR, student)).toBe(true);
    expect(() => assertAssignedAdvisor(ASSIGNED_ADVISOR, student)).not.toThrow();
  });

  test("rejects another advisor or a previously assigned advisor whose assignment ended", () => {
    const unassigned = studentWithAdvisor([{ advisor: ID(1), endedAt: null }]);
    expect(isAssignedAdvisor(OTHER_ADVISOR, unassigned)).toBe(false);
    expect(() => assertAssignedAdvisor(OTHER_ADVISOR, unassigned)).toThrow(
      expect.objectContaining({ statusCode: 403, code: "NOT_ASSIGNED_ADVISOR" }),
    );

    const ended = studentWithAdvisor([{ advisor: ID(1), endedAt: new Date("2026-01-01T00:00:00Z") }]);
    expect(isAssignedAdvisor(ASSIGNED_ADVISOR, ended)).toBe(false);
    expect(() => assertAssignedAdvisor(ASSIGNED_ADVISOR, ended)).toThrow(
      expect.objectContaining({ statusCode: 403, code: "NOT_ASSIGNED_ADVISOR" }),
    );
  });
});
