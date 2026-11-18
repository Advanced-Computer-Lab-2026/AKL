import type {
  AdvisingLifecycleStage,
  BlockingParty,
  PendingRequestType,
} from "./types";

export const WORKFLOW_STATUS_META: Record<
  string,
  { label: string; badgeClass: string }
> = {
  // Normal Student statuses
  NO_SCHEDULE: {
    label: "No Schedule",
    badgeClass: "bg-pill text-pill-foreground",
  },
  SCHEDULE_ASSIGNED: {
    label: "Assigned",
    badgeClass: "bg-passed text-passed-foreground",
  },
  SWAP_REQUEST_OPEN: {
    label: "Swap Open",
    badgeClass: "bg-pill-urgent text-pill-urgent-foreground",
  },
  SWAP_COMPLETED: {
    label: "Swap Completed",
    badgeClass: "bg-passed text-passed-foreground",
  },
  SWAP_WITHDRAWN: {
    label: "Swap Withdrawn",
    badgeClass: "bg-pill text-pill-foreground",
  },
  SWAP_EXPIRED: {
    label: "Swap Expired",
    badgeClass: "bg-pill text-pill-foreground",
  },
  // Advising Student statuses
  NOT_STARTED: {
    label: "Not Started",
    badgeClass: "bg-pill text-pill-foreground",
  },
  DRAFT: {
    label: "Draft",
    badgeClass: "bg-pill text-pill-foreground",
  },
  READY_FOR_STUDENT_REVIEW: {
    label: "Ready for Review",
    badgeClass: "bg-pill-urgent text-pill-urgent-foreground",
  },
  CHANGE_REQUEST_PENDING: {
    label: "Change Request Pending",
    badgeClass: "bg-pill-urgent text-pill-urgent-foreground",
  },
  PENDING_APPROVAL: {
    label: "Pending Approval",
    badgeClass: "bg-pill-urgent text-pill-urgent-foreground",
  },
  AWAITING_PAYMENT_CHOICE: {
    label: "Awaiting Payment Choice",
    badgeClass: "bg-pill-urgent text-pill-urgent-foreground",
  },
  DEFERRED_TO_NEXT_INSTALLMENT: {
    label: "Deferred Charge",
    badgeClass: "bg-pill text-pill-foreground",
  },
  READY_TO_PROCESS: {
    label: "Ready to Process",
    badgeClass: "bg-passed text-passed-foreground",
  },
  PROCESSED: {
    label: "Processed",
    badgeClass: "bg-passed text-passed-foreground",
  },
  REOPENED: {
    label: "Reopened",
    badgeClass: "bg-pill-urgent text-pill-urgent-foreground",
  },
};

export const BLOCKING_PARTY_META: Record<
  BlockingParty,
  { label: string; badgeClass: string }
> = {
  COORDINATOR: {
    label: "Coordinator",
    badgeClass: "bg-pill-urgent text-pill-urgent-foreground",
  },
  ADVISOR: {
    label: "Advisor",
    badgeClass: "bg-pill text-pill-foreground",
  },
  STUDENT: {
    label: "Student",
    badgeClass: "bg-pill text-pill-foreground",
  },
  FINANCE: {
    label: "Finance",
    badgeClass: "bg-pill text-pill-foreground",
  },
  SYSTEM: {
    label: "System",
    badgeClass: "bg-pill text-pill-foreground",
  },
  NONE: {
    label: "None",
    badgeClass: "bg-passed text-passed-foreground",
  },
};

export const REQUEST_TYPE_LABELS: Record<PendingRequestType, string> = {
  MANDATORY_REMOVAL: "Mandatory Removal",
  EXTRA_HOURS: "Extra Hours",
  SLOT_CHANGE: "Slot Change",
  GROUP_SWAP: "Group Swap",
  GRADUATION_PLAN: "Graduation Plan",
  EXIT_EXAM: "Exit Exam",
  FINANCIAL_REVERSAL: "Financial Reversal",
};

export const LIFECYCLE_STAGE_LABELS: Record<AdvisingLifecycleStage, string> = {
  draft: "Draft",
  review: "Student Review",
  changeRequest: "Change Request",
  approval: "Approval",
  settlement: "Settlement",
  processing: "Processing",
};
