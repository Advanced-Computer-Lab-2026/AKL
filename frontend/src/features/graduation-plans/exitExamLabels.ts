import type { ExitExamReason, ExitExamStatus } from "./api";

export const EXIT_EXAM_REASON_LABEL: Record<ExitExamReason, string> = {
  NOT_OFFERED: "Not offered before graduation",
  NO_VALID_PLACEMENT: "No valid term left for it",
  OTHER: "Other reason",
};

export const EXIT_EXAM_STATUS_LABEL: Record<ExitExamStatus, string> = {
  PENDING: "Pending",
  APPROVED: "Approved",
  REJECTED: "Rejected",
};
