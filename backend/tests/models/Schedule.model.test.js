const Schedule = require("../../src/models/Schedule.model");

const ID = "64b000000000000000000001";
const base = {
  student: ID,
  term: ID,
  scheduleType: "ADVISING",
  workflowStatus: "DRAFT",
};

describe("Schedule.statusUpdatedAt is set automatically", () => {
  test("a new schedule gets statusUpdatedAt without anyone setting it", async () => {
    const before = Date.now();
    const schedule = new Schedule(base);

    await schedule.validate();

    expect(schedule.statusUpdatedAt).toBeInstanceOf(Date);
    expect(schedule.statusUpdatedAt.getTime()).toBeGreaterThanOrEqual(before);
  });

  test("an explicit statusUpdatedAt on the same save is kept", async () => {
    const explicit = new Date("2026-10-01T10:00:00Z");
    const schedule = new Schedule({ ...base, statusUpdatedAt: explicit });

    await schedule.validate();

    expect(schedule.statusUpdatedAt.toISOString()).toBe(explicit.toISOString());
  });

  test("changing workflowStatus on an existing schedule updates it", async () => {
    const old = new Date("2026-09-01T00:00:00Z");
    const schedule = Schedule.hydrate({ _id: ID, ...base, statusUpdatedAt: old });

    schedule.workflowStatus = "READY_FOR_STUDENT_REVIEW";
    await schedule.validate();

    expect(schedule.statusUpdatedAt.getTime()).toBeGreaterThan(old.getTime());
  });

  test("changing anything else leaves it alone", async () => {
    const old = new Date("2026-09-01T00:00:00Z");
    const schedule = Schedule.hydrate({ _id: ID, ...base, statusUpdatedAt: old });

    schedule.groupNumber = 4;
    await schedule.validate();

    expect(schedule.statusUpdatedAt.toISOString()).toBe(old.toISOString());
  });

  test("blockingStep is no longer part of the schema", () => {
    expect(Schedule.schema.path("blockingStep")).toBeUndefined();
    const indexedFields = Schedule.schema.indexes().flatMap(([fields]) => Object.keys(fields));
    expect(indexedFields).not.toContain("blockingStep");
  });
});
