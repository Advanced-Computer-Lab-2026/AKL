import type { NotificationImportance, NotificationType } from "./types";

export interface NotificationTypeBadge {
  label: string;
  badgeClass: string;
}

const URGENT_BADGE = "bg-pill-urgent text-pill-urgent-foreground";
const PASSED_BADGE = "bg-passed text-passed-foreground";
const NEUTRAL_BADGE = "bg-pill text-pill-foreground";

const NOTIFICATION_TYPE_BADGES: Record<
  NotificationType,
  NotificationTypeBadge
> = {
  // Normal Student (Req 117)
  SWAP_REQUEST_OPEN: {
    label: "Swap Open",
    badgeClass: NEUTRAL_BADGE,
  },
  SWAP_COMPLETED: {
    label: "Swap Completed",
    badgeClass: PASSED_BADGE,
  },
  // Advising Student (Req 117)
  ADVISING_SCHEDULE_READY_FOR_REVIEW: {
    label: "Schedule Review",
    badgeClass: URGENT_BADGE,
  },
  SLOT_CHANGE_DECIDED: {
    label: "Slot Change Decision",
    badgeClass: NEUTRAL_BADGE,
  },
  SCHEDULE_PROCESSED: {
    label: "Schedule Processed",
    badgeClass: PASSED_BADGE,
  },
  SCHEDULE_REOPENED: {
    label: "Schedule Reopened",
    badgeClass: URGENT_BADGE,
  },
  EXTRA_HOURS_DECIDED: {
    label: "Extra Hours Decision",
    badgeClass: NEUTRAL_BADGE,
  },
  PAYMENT_COMPLETED: {
    label: "Payment Completed",
    badgeClass: PASSED_BADGE,
  },
  CHARGE_DEFERRED: {
    label: "Charge Deferred",
    badgeClass: NEUTRAL_BADGE,
  },
  REFUND_ISSUED: {
    label: "Refund Issued",
    badgeClass: PASSED_BADGE,
  },
  GRADUATION_PLAN_DECIDED: {
    label: "Graduation Plan",
    badgeClass: NEUTRAL_BADGE,
  },
  EXIT_EXAM_DECIDED: {
    label: "Exit Exam Decision",
    badgeClass: NEUTRAL_BADGE,
  },
  ROOM_REQUEST_DECIDED: {
    label: "Room Request",
    badgeClass: NEUTRAL_BADGE,
  },
  // Advisor (Req 119)
  ADVISOR_STUDENT_ASSIGNED: {
    label: "Student Assigned",
    badgeClass: NEUTRAL_BADGE,
  },
  SLOT_CHANGE_SUBMITTED: {
    label: "Slot Change Request",
    badgeClass: URGENT_BADGE,
  },
  SLOT_CHANGE_WITHDRAWN: {
    label: "Slot Change Withdrawn",
    badgeClass: NEUTRAL_BADGE,
  },
  // Coordinator (Req 120)
  GRADUATION_PLAN_SUBMITTED: {
    label: "Graduation Plan Action",
    badgeClass: URGENT_BADGE,
  },
  EXIT_EXAM_ACTION_REQUIRED: {
    label: "Exit Exam Action",
    badgeClass: URGENT_BADGE,
  },
  MANDATORY_REMOVAL_ACTION_REQUIRED: {
    label: "Removal Request Action",
    badgeClass: URGENT_BADGE,
  },
  EXTRA_HOURS_ACTION_REQUIRED: {
    label: "Extra Hours Action",
    badgeClass: URGENT_BADGE,
  },
  FINANCIAL_REVERSAL_ACTION_REQUIRED: {
    label: "Financial Reversal Action",
    badgeClass: URGENT_BADGE,
  },
  ROOM_REQUEST_ACTION_REQUIRED: {
    label: "Room Request Action",
    badgeClass: URGENT_BADGE,
  },
  // Advisor & Coordinator (Req 121)
  ADVISING_DEADLINE_REMINDER: {
    label: "Deadline Reminder",
    badgeClass: URGENT_BADGE,
  },
};

function formatFallbackType(type: string): string {
  return type
    .toLowerCase()
    .split("_")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export function getNotificationTypeBadge(type: string): NotificationTypeBadge {
  if (type in NOTIFICATION_TYPE_BADGES) {
    return NOTIFICATION_TYPE_BADGES[type as NotificationType];
  }
  return {
    label: formatFallbackType(type || "Notification"),
    badgeClass: NEUTRAL_BADGE,
  };
}

const HIGH_IMPORTANCE_TYPES = new Set<string>([
  "ADVISING_DEADLINE_REMINDER",
  "ADVISING_SCHEDULE_READY_FOR_REVIEW",
  "SCHEDULE_REOPENED",
  "EXTRA_HOURS_ACTION_REQUIRED",
  "MANDATORY_REMOVAL_ACTION_REQUIRED",
  "EXIT_EXAM_ACTION_REQUIRED",
  "ROOM_REQUEST_ACTION_REQUIRED",
  "FINANCIAL_REVERSAL_ACTION_REQUIRED",
  "GRADUATION_PLAN_SUBMITTED",
  "SLOT_CHANGE_SUBMITTED",
]);

const MEDIUM_IMPORTANCE_TYPES = new Set<string>([
  "SWAP_COMPLETED",
  "SCHEDULE_PROCESSED",
  "SLOT_CHANGE_DECIDED",
  "EXTRA_HOURS_DECIDED",
  "GRADUATION_PLAN_DECIDED",
  "EXIT_EXAM_DECIDED",
  "ROOM_REQUEST_DECIDED",
  "REFUND_ISSUED",
  "PAYMENT_COMPLETED",
  "CHARGE_DEFERRED",
]);

export function getNotificationImportance(type: string): NotificationImportance {
  if (HIGH_IMPORTANCE_TYPES.has(type)) return "HIGH";
  if (MEDIUM_IMPORTANCE_TYPES.has(type)) return "MEDIUM";
  return "LOW";
}

export function getNotificationImportanceWeight(type: string): number {
  const importance = getNotificationImportance(type);
  switch (importance) {
    case "HIGH":
      return 3;
    case "MEDIUM":
      return 2;
    case "LOW":
    default:
      return 1;
  }
}

const WARNING_NOTIFICATION_TYPES = new Set<string>([
  "ADVISING_DEADLINE_REMINDER",
]);

/** Only true warnings (e.g. deadline reminders) should display a warning icon. */
export function isWarningNotification(type: string): boolean {
  return WARNING_NOTIFICATION_TYPES.has(type);
}

