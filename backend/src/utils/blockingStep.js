/**
 * @file blockingStep.js
 * @description What an ADVISING student's schedule is waiting for, derived
 * from its workflowStatus (SchemaPlan Q7: derived, never stored). Changing a
 * schedule's status automatically changes its blocking step.
 */

const {
  AdvisingWorkflowStatus,
  NormalWorkflowStatus,
  Role,
  ScheduleType,
} = require("../models/enums");

/**
 * One entry per AdvisingWorkflowStatus: who the schedule is waiting on (`by`,
 * a Role value) and a short description. null means nothing is blocking.
 * NOT_STARTED depends on whether the student has an advisor; see getBlockingInfo.
 */
const ADVISING_BLOCKERS = Object.freeze({
  [AdvisingWorkflowStatus.NOT_STARTED]: Object.freeze({
    withoutAdvisor: Object.freeze({
      by: Role.COORDINATOR,
      text: "Waiting for an advisor to be assigned",
    }),
    withAdvisor: Object.freeze({
      by: Role.ADVISOR,
      text: "Waiting for the advisor to start the draft",
    }),
  }),
  [AdvisingWorkflowStatus.DRAFT]: Object.freeze({
    by: Role.ADVISOR,
    text: "The advisor is building the draft",
  }),
  [AdvisingWorkflowStatus.READY_FOR_STUDENT_REVIEW]: Object.freeze({
    by: Role.STUDENT,
    text: "Waiting for the student to review the schedule",
  }),
  [AdvisingWorkflowStatus.CHANGE_REQUEST_PENDING]: Object.freeze({
    by: Role.ADVISOR,
    text: "Waiting for the advisor to answer the change request",
  }),
  [AdvisingWorkflowStatus.PENDING_APPROVAL]: Object.freeze({
    by: Role.COORDINATOR,
    text: "Waiting for coordinator approval",
  }),
  [AdvisingWorkflowStatus.AWAITING_PAYMENT_CHOICE]: Object.freeze({
    by: Role.STUDENT,
    text: "Waiting for the student to pick a payment option",
  }),
  [AdvisingWorkflowStatus.DEFERRED_TO_NEXT_INSTALLMENT]: Object.freeze({
    by: Role.STUDENT,
    text: "Payment was postponed to the next installment; waiting for the student to pay",
  }),
  [AdvisingWorkflowStatus.READY_TO_PROCESS]: Object.freeze({
    by: Role.ADVISOR,
    text: "Ready for the advisor to process",
  }),
  [AdvisingWorkflowStatus.PROCESSED]: null,
  [AdvisingWorkflowStatus.REOPENED]: Object.freeze({
    by: Role.ADVISOR,
    text: "Reopened; waiting for the advisor to revise the schedule",
  }),
});

/** The parties a schedule can wait on (the values accepted by `?blockingStep=`). */
const BLOCKING_PARTIES = Object.freeze([
  Role.STUDENT,
  Role.ADVISOR,
  Role.COORDINATOR,
]);

/** True when the student has a current advisor (an advisorHistory entry that hasn't ended). */
const hasCurrentAdvisor = (student) =>
  (student?.studentProfile?.advisorHistory ?? []).some(
    (entry) => entry.advisor && !entry.endedAt,
  );

/**
 * What an advising schedule is waiting for.
 * A missing schedule counts as NOT_STARTED (the same status the lists show).
 * Normal-student (STANDARD) schedules and unknown statuses return null.
 *
 * @param {{ scheduleType?: string, workflowStatus?: string } | null} schedule
 * @param {{ studentProfile?: { advisorHistory?: Object[] } }} student
 * @returns {{ by: string, text: string } | null}
 */
const getBlockingInfo = (schedule, student) => {
  if (schedule && schedule.scheduleType !== ScheduleType.ADVISING) return null;

  const status = schedule?.workflowStatus ?? AdvisingWorkflowStatus.NOT_STARTED;
  const blocker = ADVISING_BLOCKERS[status];
  if (!blocker) return null;

  if (status === AdvisingWorkflowStatus.NOT_STARTED) {
    const variant = hasCurrentAdvisor(student)
      ? blocker.withAdvisor
      : blocker.withoutAdvisor;
    return { by: variant.by, text: variant.text };
  }

  return { by: blocker.by, text: blocker.text };
};

/**
 * The inverse of the map, for filtering in the database: which statuses wait
 * on `by`. NOT_STARTED is reported separately because it also depends on
 * whether the student has an advisor.
 *
 * @param {string} by - A value from BLOCKING_PARTIES.
 * @returns {{ statuses: string[], notStarted: "withAdvisor" | "withoutAdvisor" | null }}
 */
const getStatusesBlockedBy = (by) => {
  const statuses = Object.entries(ADVISING_BLOCKERS)
    .filter(
      ([status, blocker]) =>
        status !== AdvisingWorkflowStatus.NOT_STARTED && blocker?.by === by,
    )
    .map(([status]) => status);

  const notStartedBlocker =
    ADVISING_BLOCKERS[AdvisingWorkflowStatus.NOT_STARTED];
  const notStarted =
    notStartedBlocker.withAdvisor.by === by
      ? "withAdvisor"
      : notStartedBlocker.withoutAdvisor.by === by
        ? "withoutAdvisor"
        : null;

  return { statuses, notStarted };
};

/** Normal student schedule blockers (Req 122). */
const NORMAL_BLOCKERS = Object.freeze({
  NO_SCHEDULE: Object.freeze({
    by: "SYSTEM",
    text: "Awaiting standard schedule assignment",
  }),
  [NormalWorkflowStatus.SCHEDULE_ASSIGNED]: Object.freeze({
    by: "NONE",
    text: "Standard schedule assigned",
  }),
  [NormalWorkflowStatus.SWAP_REQUEST_OPEN]: Object.freeze({
    by: Role.STUDENT,
    text: "Open group swap request awaiting match or completion",
  }),
  [NormalWorkflowStatus.SWAP_COMPLETED]: Object.freeze({
    by: "NONE",
    text: "Group swap completed; schedule finalized",
  }),
  [NormalWorkflowStatus.SWAP_WITHDRAWN]: Object.freeze({
    by: "NONE",
    text: "Group swap withdrawn; original schedule active",
  }),
  [NormalWorkflowStatus.SWAP_EXPIRED]: Object.freeze({
    by: "NONE",
    text: "Group swap expired; original schedule active",
  }),
});

/**
 * Derives the system-derived blocking step for a NORMAL student schedule (Req 122).
 *
 * @param {string} [status]
 * @returns {{ by: string, text: string }}
 */
const deriveNormalBlockingStep = (status) => {
  const normalStatus = status || "NO_SCHEDULE";
  return NORMAL_BLOCKERS[normalStatus] || NORMAL_BLOCKERS.NO_SCHEDULE;
};

/** Advising lifecycle stages for Coordinator Dashboard grouping (Req 122). */
const ADVISING_LIFECYCLE_BUCKETS = Object.freeze({
  [AdvisingWorkflowStatus.NOT_STARTED]: "draft",
  [AdvisingWorkflowStatus.DRAFT]: "draft",
  [AdvisingWorkflowStatus.REOPENED]: "draft",
  [AdvisingWorkflowStatus.READY_FOR_STUDENT_REVIEW]: "review",
  [AdvisingWorkflowStatus.CHANGE_REQUEST_PENDING]: "changeRequest",
  [AdvisingWorkflowStatus.PENDING_APPROVAL]: "approval",
  [AdvisingWorkflowStatus.AWAITING_PAYMENT_CHOICE]: "settlement",
  [AdvisingWorkflowStatus.DEFERRED_TO_NEXT_INSTALLMENT]: "settlement",
  [AdvisingWorkflowStatus.READY_TO_PROCESS]: "processing",
  [AdvisingWorkflowStatus.PROCESSED]: "processing",
});

/**
 * Maps an AdvisingWorkflowStatus to its lifecycle pipeline bucket (Req 122).
 *
 * @param {string} [status]
 * @returns {"draft" | "review" | "changeRequest" | "approval" | "settlement" | "processing"}
 */
const deriveAdvisingLifecycleBucket = (status) =>
  ADVISING_LIFECYCLE_BUCKETS[status] || "draft";

module.exports = {
  ADVISING_BLOCKERS,
  NORMAL_BLOCKERS,
  BLOCKING_PARTIES,
  getBlockingInfo,
  getStatusesBlockedBy,
  deriveNormalBlockingStep,
  ADVISING_LIFECYCLE_BUCKETS,
  deriveAdvisingLifecycleBucket,
};
