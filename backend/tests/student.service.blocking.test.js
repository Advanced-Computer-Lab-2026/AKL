// The teammate's coordinator/admin student list (student.service.js) after the
// blocking step became derived: the ?blockingStep= filter and the computed field.
jest.mock("../src/models", () => ({
  User: { aggregate: jest.fn() },
  AcademicTerm: { findOne: jest.fn() },
  Schedule: { findOne: jest.fn() },
}));

const models = require("../src/models");
const { listStudents } = require("../src/services/student.service");

const query = (result) => {
  const q = { select: () => q, sort: () => q, lean: () => Promise.resolve(result) };
  return q;
};

const student = (id, studentType, advisorHistory, currentSchedule) => ({
  _id: id,
  fullName: id,
  email: `${id}@student.guc.edu.eg`,
  isActive: true,
  studentProfile: { studentId: "60-12345", studentType, advisorHistory },
  currentSchedule,
});

let rows;
beforeEach(() => {
  jest.clearAllMocks();
  rows = [];
  models.AcademicTerm.findOne.mockReturnValue(query({ _id: "t1" }));
  models.User.aggregate.mockImplementation(async () => [{ data: rows, count: [{ total: rows.length }] }]);
});

const pipelineMatches = () =>
  models.User.aggregate.mock.calls[0][0].filter((stage) => stage.$match).map((stage) => stage.$match);

describe("?blockingStep= filter", () => {
  test("ADVISOR -> advisor-blocked statuses, plus NOT_STARTED (or no schedule) when an advisor is assigned", async () => {
    await listStudents({ blockingStep: "ADVISOR" });

    const filter = pipelineMatches().find((match) => match.$or);
    expect(filter["studentProfile.studentType"]).toBe("ADVISING");
    expect(filter.$or[0]["currentSchedule.workflowStatus"].$in.sort()).toEqual([
      "CHANGE_REQUEST_PENDING",
      "DRAFT",
      "READY_TO_PROCESS",
      "REOPENED",
    ]);
    expect(filter.$or[1]).toEqual({
      "currentSchedule.workflowStatus": { $in: ["NOT_STARTED", null] },
      currentAdvisorId: { $ne: null },
    });
  });

  test("COORDINATOR -> PENDING_APPROVAL, plus NOT_STARTED without an advisor", async () => {
    await listStudents({ blockingStep: "COORDINATOR" });

    const filter = pipelineMatches().find((match) => match.$or);
    expect(filter.$or[0]["currentSchedule.workflowStatus"].$in).toEqual(["PENDING_APPROVAL"]);
    expect(filter.$or[1].currentAdvisorId).toBeNull();
  });

  test("STUDENT -> only student-blocked statuses (no NOT_STARTED branch)", async () => {
    await listStudents({ blockingStep: "STUDENT" });

    const filter = pipelineMatches().find((match) => match.$or);
    expect(filter.$or).toHaveLength(1);
    expect(filter.$or[0]["currentSchedule.workflowStatus"].$in.sort()).toEqual([
      "AWAITING_PAYMENT_CHOICE",
      "DEFERRED_TO_NEXT_INSTALLMENT",
      "READY_FOR_STUDENT_REVIEW",
    ]);
  });

  test("an unknown value is a 400", async () => {
    await expect(listStudents({ blockingStep: "Waiting for coordinator approval" })).rejects.toMatchObject({
      statusCode: 400,
      code: "VALIDATION_ERROR",
    });
  });

  test("no longer matches on a stored currentSchedule.blockingStep", async () => {
    await listStudents({ blockingStep: "ADVISOR" });

    expect(JSON.stringify(models.User.aggregate.mock.calls[0][0])).not.toContain('"currentSchedule.blockingStep"');
  });
});

describe("blockingStep in the list response", () => {
  test("advising students get the derived { by, text }; normal students get null", async () => {
    rows = [
      student("drafting", "ADVISING", [{ advisor: "a1", endedAt: null }], { scheduleType: "ADVISING", workflowStatus: "DRAFT" }),
      student("no-schedule", "ADVISING", [], undefined),
      student("normal", "NORMAL", [], { scheduleType: "STANDARD", workflowStatus: "SCHEDULE_ASSIGNED" }),
    ];

    const { data } = await listStudents({});
    const byId = Object.fromEntries(data.map((s) => [s.id, s.studentProfile.blockingStep]));

    expect(byId.drafting).toEqual({ by: "ADVISOR", text: "The advisor is building the draft" });
    expect(byId["no-schedule"]).toEqual({ by: "COORDINATOR", text: "Waiting for an advisor to be assigned" });
    expect(byId.normal).toBeNull();
  });
});
