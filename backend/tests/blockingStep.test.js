const { AdvisingWorkflowStatus } = require("../src/models/enums");
const {
  ADVISING_BLOCKERS,
  BLOCKING_PARTIES,
  getBlockingInfo,
  getStatusesBlockedBy,
  deriveNormalBlockingStep,
  deriveAdvisingLifecycleBucket,
} = require("../src/utils/blockingStep");

const withAdvisor = { studentProfile: { advisorHistory: [{ advisor: "a1", endedAt: null }] } };
const withoutAdvisor = { studentProfile: { advisorHistory: [] } };
const endedAdvisor = { studentProfile: { advisorHistory: [{ advisor: "a1", endedAt: new Date() }] } };
const advising = (workflowStatus) => ({ scheduleType: "ADVISING", workflowStatus });

describe("dashboard workflow derivation", () => {
  test.each([
    ["NO_SCHEDULE", "SYSTEM"],
    ["SCHEDULE_ASSIGNED", "NONE"],
    ["SWAP_REQUEST_OPEN", "STUDENT"],
    ["SWAP_COMPLETED", "NONE"],
    ["SWAP_WITHDRAWN", "NONE"],
    ["SWAP_EXPIRED", "NONE"],
  ])("normal %s waits on %s", (status, by) => {
    expect(deriveNormalBlockingStep(status)).toEqual({ by, text: expect.any(String) });
  });

  test.each([
    ["NOT_STARTED", "draft"],
    ["DRAFT", "draft"],
    ["REOPENED", "draft"],
    ["READY_FOR_STUDENT_REVIEW", "review"],
    ["CHANGE_REQUEST_PENDING", "changeRequest"],
    ["PENDING_APPROVAL", "approval"],
    ["AWAITING_PAYMENT_CHOICE", "settlement"],
    ["DEFERRED_TO_NEXT_INSTALLMENT", "settlement"],
    ["READY_TO_PROCESS", "processing"],
    ["PROCESSED", "processing"],
  ])("advising %s belongs to %s", (status, stage) => {
    expect(deriveAdvisingLifecycleBucket(status)).toBe(stage);
  });
});

describe("ADVISING_BLOCKERS", () => {
  test("has an entry for every advising workflow status (fails if a status is added without one)", () => {
    expect(Object.keys(ADVISING_BLOCKERS).sort()).toEqual(
      Object.values(AdvisingWorkflowStatus).sort(),
    );
  });

  test("every blocker names a valid party and has text", () => {
    const entries = Object.values(ADVISING_BLOCKERS)
      .flatMap((b) => (b && "withAdvisor" in b ? [b.withAdvisor, b.withoutAdvisor] : [b]))
      .filter(Boolean);
    for (const blocker of entries) {
      expect(BLOCKING_PARTIES).toContain(blocker.by);
      expect(blocker.text.trim()).not.toBe("");
    }
  });
});

describe("getBlockingInfo", () => {
  test.each([
    ["DRAFT", "ADVISOR"],
    ["READY_FOR_STUDENT_REVIEW", "STUDENT"],
    ["CHANGE_REQUEST_PENDING", "ADVISOR"],
    ["PENDING_APPROVAL", "COORDINATOR"],
    ["AWAITING_PAYMENT_CHOICE", "STUDENT"],
    ["DEFERRED_TO_NEXT_INSTALLMENT", "STUDENT"],
    ["READY_TO_PROCESS", "ADVISOR"],
    ["REOPENED", "ADVISOR"],
  ])("%s waits on %s", (status, by) => {
    expect(getBlockingInfo(advising(status), withAdvisor)).toEqual({
      by,
      text: ADVISING_BLOCKERS[status].text,
    });
  });

  test("PROCESSED: nothing is blocking", () => {
    expect(getBlockingInfo(advising("PROCESSED"), withAdvisor)).toBeNull();
  });

  test("NOT_STARTED without an advisor waits on the coordinator to assign one", () => {
    expect(getBlockingInfo(advising("NOT_STARTED"), withoutAdvisor)).toEqual({
      by: "COORDINATOR",
      text: "Waiting for an advisor to be assigned",
    });
  });

  test("NOT_STARTED with an advisor waits on the advisor", () => {
    expect(getBlockingInfo(advising("NOT_STARTED"), withAdvisor)).toEqual({
      by: "ADVISOR",
      text: "Waiting for the advisor to start the draft",
    });
  });

  test("an ENDED assignment is not a current advisor", () => {
    expect(getBlockingInfo(advising("NOT_STARTED"), endedAdvisor).by).toBe("COORDINATOR");
  });

  test("a missing schedule counts as NOT_STARTED", () => {
    expect(getBlockingInfo(null, withoutAdvisor).by).toBe("COORDINATOR");
    expect(getBlockingInfo(null, withAdvisor).by).toBe("ADVISOR");
  });

  test("normal-student (STANDARD) schedules and unknown statuses have no blocker", () => {
    expect(getBlockingInfo({ scheduleType: "STANDARD", workflowStatus: "SCHEDULE_ASSIGNED" }, withAdvisor)).toBeNull();
    expect(getBlockingInfo(advising("SOMETHING_NEW"), withAdvisor)).toBeNull();
  });

  test("changes as soon as the status changes", () => {
    const schedule = advising("DRAFT");
    expect(getBlockingInfo(schedule, withAdvisor).by).toBe("ADVISOR");
    schedule.workflowStatus = "READY_FOR_STUDENT_REVIEW";
    expect(getBlockingInfo(schedule, withAdvisor).by).toBe("STUDENT");
  });
});

describe("getStatusesBlockedBy (the inverted map)", () => {
  test("STUDENT", () => {
    expect(getStatusesBlockedBy("STUDENT")).toEqual({
      statuses: expect.arrayContaining(["READY_FOR_STUDENT_REVIEW", "AWAITING_PAYMENT_CHOICE", "DEFERRED_TO_NEXT_INSTALLMENT"]),
      notStarted: null,
    });
    expect(getStatusesBlockedBy("STUDENT").statuses).toHaveLength(3);
  });

  test("ADVISOR includes NOT_STARTED only for students who have an advisor", () => {
    const result = getStatusesBlockedBy("ADVISOR");
    expect(result.statuses.sort()).toEqual(["CHANGE_REQUEST_PENDING", "DRAFT", "READY_TO_PROCESS", "REOPENED"]);
    expect(result.notStarted).toBe("withAdvisor");
  });

  test("COORDINATOR includes NOT_STARTED only for students without an advisor", () => {
    expect(getStatusesBlockedBy("COORDINATOR")).toEqual({
      statuses: ["PENDING_APPROVAL"],
      notStarted: "withoutAdvisor",
    });
  });

  test("never includes PROCESSED", () => {
    for (const by of BLOCKING_PARTIES) {
      expect(getStatusesBlockedBy(by).statuses).not.toContain("PROCESSED");
    }
  });
});
