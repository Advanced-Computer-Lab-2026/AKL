const Schedule = require("../src/models/Schedule.model");
const { changeWorkflowStatus } = require("../src/services/scheduleWorkflow.service");
const { getBlockingInfo } = require("../src/utils/blockingStep");

const ID = "64b000000000000000000001";
const ACTOR = { _id: "64b0000000000000000000a1" };
const OLD = new Date("2026-09-01T00:00:00Z");

/** An existing (not new) schedule whose save() runs validation (and so the hook) without a database. */
const existingSchedule = (overrides = {}) => {
  const schedule = Schedule.hydrate({
    _id: ID,
    student: ID,
    term: ID,
    scheduleType: "ADVISING",
    workflowStatus: "DRAFT",
    statusUpdatedAt: OLD,
    ...overrides,
  });
  jest.spyOn(schedule, "save").mockImplementation(async function save() {
    await this.validate();
    return this;
  });
  return schedule;
};

describe("changeWorkflowStatus", () => {
  test("changes the status through save(), so statusUpdatedAt and the blocking step follow", async () => {
    const schedule = existingSchedule();

    const saved = await changeWorkflowStatus(schedule, "READY_FOR_STUDENT_REVIEW", ACTOR);

    expect(schedule.save).toHaveBeenCalledTimes(1);
    expect(saved.workflowStatus).toBe("READY_FOR_STUDENT_REVIEW");
    expect(saved.statusUpdatedAt.getTime()).toBeGreaterThan(OLD.getTime());
    expect(String(saved.updatedBy)).toBe(ACTOR._id);
    expect(getBlockingInfo(saved, {}).by).toBe("STUDENT");
  });

  test("rejects a status from the wrong list (normal status on an advising schedule)", async () => {
    const schedule = existingSchedule();

    await expect(changeWorkflowStatus(schedule, "SWAP_COMPLETED", ACTOR)).rejects.toMatchObject({
      statusCode: 400,
      code: "INVALID_WORKFLOW_STATUS",
    });
    expect(schedule.save).not.toHaveBeenCalled();
  });

  test("refuses a lean object, which would bypass the save hook", async () => {
    await expect(
      changeWorkflowStatus({ scheduleType: "ADVISING", workflowStatus: "DRAFT" }, "PROCESSED", ACTOR),
    ).rejects.toThrow(/lean object/);
  });

  test("works for STANDARD schedules with normal statuses", async () => {
    const schedule = existingSchedule({ scheduleType: "STANDARD", workflowStatus: "SCHEDULE_ASSIGNED" });

    const saved = await changeWorkflowStatus(schedule, "SWAP_REQUEST_OPEN", ACTOR);

    expect(saved.workflowStatus).toBe("SWAP_REQUEST_OPEN");
  });
});
