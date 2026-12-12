import type { PageMeta } from "@/lib/api";

export type NotificationImportance = "HIGH" | "MEDIUM" | "LOW";

export type NotificationType =
  // Normal Student (Req 117)
  | "SWAP_REQUEST_OPEN"
  | "SWAP_COMPLETED"
  // Advising Student (Req 117)
  | "ADVISING_SCHEDULE_READY_FOR_REVIEW"
  | "SLOT_CHANGE_DECIDED"
  | "SCHEDULE_PROCESSED"
  | "SCHEDULE_REOPENED"
  | "EXTRA_HOURS_DECIDED"
  | "PAYMENT_COMPLETED"
  | "CHARGE_DEFERRED"
  | "REFUND_ISSUED"
  | "GRADUATION_PLAN_DECIDED"
  | "EXIT_EXAM_DECIDED"
  // Room reservations (every student)
  | "ROOM_REQUEST_DECIDED"
  // Advisor (Req 119)
  | "ADVISOR_STUDENT_ASSIGNED"
  | "SLOT_CHANGE_SUBMITTED"
  | "SLOT_CHANGE_WITHDRAWN"
  // Coordinator (Req 120)
  | "GRADUATION_PLAN_SUBMITTED"
  | "EXIT_EXAM_ACTION_REQUIRED"
  | "MANDATORY_REMOVAL_ACTION_REQUIRED"
  | "EXTRA_HOURS_ACTION_REQUIRED"
  | "FINANCIAL_REVERSAL_ACTION_REQUIRED"
  | "ROOM_REQUEST_ACTION_REQUIRED"
  // Advisor & Coordinator (Req 121)
  | "ADVISING_DEADLINE_REMINDER";

export type RelatedModel =
  | "REQUEST"
  | "PAYMENT"
  | "SCHEDULE"
  | "SWAP_REQUEST"
  | "SLOT_CHANGE_REQUEST"
  | "EXTRA_HOURS_REQUEST"
  | "MANDATORY_REMOVAL_REQUEST"
  | "GRADUATION_PLAN"
  | "EXIT_EXAM_REQUEST"
  | "FINANCIAL_REVERSAL_REQUEST"
  | "ROOM_REQUEST"
  | "USER"
  | "TERM";

export interface RelatedEntity {
  model: RelatedModel | string;
  id: string;
}

export interface Notification {
  _id: string;
  type: NotificationType | string;
  title: string;
  message: string;
  related?: RelatedEntity | null;
  isRead: boolean;
  createdAt: string;
}

export interface NotificationPageMeta extends PageMeta {
  unreadOnly: boolean;
}
