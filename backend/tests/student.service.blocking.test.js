// The coordinator/admin student list (student.service.js) after the blocking
// step became derived from the workflow status: the ?blockingStep= filter and
// the computed field in each row.
jest.mock("../src/models", () => ({
  User: { aggregate: jest.fn() },
  AcademicTerm: { findOne: jest.fn() },
}));

const models = require("../src/models");
const { listStudents } = require("../src/services/student.service");

const query = (result) => {
  const q = { select: () => q, sort: () => q, lean: () => Promise.resolve(result) };
  return q;
};

/** A student as the aggregation pipeline returns it (workflowStatus is already defaulted). */
const row = (id, studentType, workflowStatus, currentAdvisor) => ({
  _id: id,
  fullName: id,
  email: `${id}@student.guc.edu.eg`,
  isActive: true,
  studentProfile: { studentId: "60-12345", studentType },
  workflowStatus,
  ...(currentAdvisor && { currentAdvisor }),
});

let rows;
beforeEach(() => {
  jest.clearAllMocks();
  rows = [];
  models.AcademicTerm.findOne.mockReturnValue(query({ _id: "t1" }));
  models.User.aggregate.mockImplementation(async () => [
    { data: rows, count: [{ total: rows.length }] },
  ]);
});

/** The $match stage that runs after the schedule and advisor are joined. */
const postMatch = () => {
  const pipeline = models.User.aggregate.mock.calls[0][0];
  return pipeline.filter((stage) => stage.$match).map((stage) => stage.$match).pop();
};

describe("?blockingStep= filter (derived from the workflow status)", () => {
  test("ADVISOR -> advisor-blocked statuses, plus NOT_STARTED when an advisor is assigned", async () => {
    await listStudents({ blockingStep: "ADVISOR" });

    const match = postMatch();
    expect(match["studentProfile.studentType"]).toBe("ADVISING");
    expect(match.$or[0].workflowStatus.$in.sort()).toEqual([
      "CHANGE_REQUEST_PENDING",
      "DRAFT",
      "READY_TO_PROCESS",
      "REOPENED",
    ]);
    expect(match.$or[1]).toEqual({
      workflowStatus: "NOT_STARTED",
      currentAdvisorId: { $ne: null },
    });
  });

  test("COORDINATOR -> PENDING_APPROVAL, plus NOT_STARTED when no advisor is assigned", async () => {
    await listStudents({ blockingStep: "COORDINATOR" });

    const match = postMatch();
    expect(match.$or[0].workflowStatus.$in).toEqual(["PENDING_APPROVAL"]);
    expect(match.$or[1]).toEqual({
      workflowStatus: "NOT_STARTED",
      currentAdvisorId: null,
    });
  });

  test("STUDENT -> only student-blocked statuses (no NOT_STARTED branch)", async () => {
    await listStudents({ blockingStep: "STUDENT" });

    const match = postMatch();
    expect(match.$or).toHaveLength(1);
    expect(match.$or[0].workflowStatus.$in.sort()).toEqual([
      "AWAITING_PAYMENT_CHOICE",
      "DEFERRED_TO_NEXT_INSTALLMENT",
      "READY_FOR_STUDENT_REVIEW",
    ]);
  });

  test("combines with ?workflowStatus=", async () => {
    await listStudents({ blockingStep: "ADVISOR", workflowStatus: "DRAFT" });

    expect(postMatch()).toMatchObject({ workflowStatus: "DRAFT", "studentProfile.studentType": "ADVISING" });
  });

  test("an unknown value is a 400", async () => {
    await expect(
      listStudents({ blockingStep: "Waiting for coordinator approval" }),
    ).rejects.toMatchObject({ statusCode: 400, code: "VALIDATION_ERROR" });
  });

  test("the pipeline no longer reads a stored blockingStep field", async () => {
    await listStudents({ blockingStep: "ADVISOR" });

    expect(JSON.stringify(models.User.aggregate.mock.calls[0][0])).not.toContain("currentSchedule.blockingStep");
    expect(JSON.stringify(models.User.aggregate.mock.calls[0][0])).not.toContain('"blockingStep":1');
  });
});

describe("blockingStep in each row", () => {
  test("advising students get the derived { by, text }; normal students get null", async () => {
    rows = [
      row("drafting", "ADVISING", "DRAFT", { _id: "a1", fullName: "Nada" }),
      row("no-advisor", "ADVISING", "NOT_STARTED", null),
      row("processed", "ADVISING", "PROCESSED", { _id: "a1", fullName: "Nada" }),
      row("normal", "NORMAL", "SCHEDULE_ASSIGNED", null),
    ];

    const { data } = await listStudents({});
    const byId = Object.fromEntries(data.map((s) => [s.id, s.studentProfile.blockingStep]));

    expect(byId.drafting).toEqual({ by: "ADVISOR", text: "The advisor is building the draft" });
    expect(byId["no-advisor"]).toEqual({ by: "COORDINATOR", text: "Waiting for an advisor to be assigned" });
    expect(byId.processed).toBeNull();
    expect(byId.normal).toBeNull();
  });

  test("an advising student WITH an advisor and NOT_STARTED waits on the advisor", async () => {
    rows = [row("has-advisor", "ADVISING", "NOT_STARTED", { _id: "a1", fullName: "Nada" })];

    const { data } = await listStudents({});

    expect(data[0].studentProfile.blockingStep).toEqual({
      by: "ADVISOR",
      text: "Waiting for the advisor to start the draft",
    });
  });
});
