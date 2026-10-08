const LABELS: Record<string, string> = {
  ADVISING: "Advising",
  NORMAL: "Normal",
  PROBATION: "Probation",
  GOOD_ACADEMIC_STANDING: "Good academic standing",
  SCHEDULE_ASSIGNED: "Schedule assigned",
  SWAP_REQUEST_OPEN: "Swap request open",
  SWAP_COMPLETED: "Swap completed",
  SWAP_WITHDRAWN: "Swap withdrawn",
  SWAP_EXPIRED: "Swap expired",
  NOT_STARTED: "Not started",
  DRAFT: "Draft",
  READY_FOR_STUDENT_REVIEW: "Ready for student review",
  CHANGE_REQUEST_PENDING: "Change request pending",
  PENDING_APPROVAL: "Pending approval",
  AWAITING_PAYMENT_CHOICE: "Awaiting payment choice",
  DEFERRED_TO_NEXT_INSTALLMENT: "Deferred to next installment",
  READY_TO_PROCESS: "Ready to process",
  PROCESSED: "Processed",
  REOPENED: "Reopened",
};

export function formatDirectoryLabel(value: string) {
  return (
    LABELS[value] ??
    value
      .replaceAll("_", " ")
      .toLowerCase()
      .replace(/^\w/, (letter) => letter.toUpperCase())
  );
}

export function formatDirectoryMajor(value: string) {
  return value === "CS"
    ? "Computer Science"
    : value === "DMET"
      ? "Digital Media Engineering & Technology"
      : formatDirectoryLabel(value);
}
