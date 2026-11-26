export const PROGRESS_STEPS = [
  "Preferences",
  "Advisor draft",
  "Your review",
  "Processed",
] as const;

export interface Progress {
  /** Index of the current step; PROGRESS_STEPS.length once everything is done. */
  step: number;
  waitingOn: string | null;
}

const REVIEW_WAITING_ON: Record<string, string> = {
  READY_FOR_STUDENT_REVIEW: "Waiting on you",
  CHANGE_REQUEST_PENDING: "Waiting on your advisor",
  PENDING_APPROVAL: "Extra hours are waiting for approval",
  AWAITING_PAYMENT_CHOICE: "Waiting on your payment choice",
  DEFERRED_TO_NEXT_INSTALLMENT: "Waiting on your advisor",
  READY_TO_PROCESS: "Waiting on your advisor",
};

/**
 * Where an advising schedule is. `preferencesDone` is true once they are
 * submitted, or once submitting has closed.
 */
export function progressStep(
  status: string,
  preferencesDone: boolean,
): Progress {
  if (status === "PROCESSED") {
    return { step: PROGRESS_STEPS.length, waitingOn: null };
  }
  if (status in REVIEW_WAITING_ON) {
    return { step: 2, waitingOn: REVIEW_WAITING_ON[status] };
  }
  return preferencesDone
    ? { step: 1, waitingOn: "Waiting on your advisor" }
    : { step: 0, waitingOn: "Waiting on you" };
}
