import type { Role } from "@/lib/auth-types";
import { COORDINATOR_EXTRA_HOURS_ROUTE } from "@/lib/navigation";
import {
  ADMIN_EXTRA_HOURS_CHARGES_REQUESTS_PATH,
  advisingStudentDetailsPath,
  COORDINATOR_EXIT_EXAMS_PATH,
  COORDINATOR_EXTRA_HOURS_CHARGES_REQUESTS_PATH,
  COORDINATOR_GRADUATION_PLANS_PATH,
  COORDINATOR_ROOM_REQUESTS_PATH,
  MY_ACADEMIC_HISTORY_PATH,
  MY_EXTRA_HOURS_PATH,
  MY_FINANCIALS_PATH,
  MY_GRADUATION_PLAN_PATH,
  MY_ROOM_RESERVATION_PATH,
  MY_SWITCH_GROUPS_PATH,
  slotChangeRequestPath,
  studentPagePath,
} from "@/lib/routes";

import { getNotificationImportanceWeight } from "./labels";
import type { Notification } from "./types";

/**
 * Checks whether a notification or warning is system-related (e.g. system outage,
 * maintenance, or infrastructure-level broadcast) as opposed to a user-specific
 * or account-specific workflow update.
 */
export function isSystemNotification(
  notification: Notification | { type?: string; title?: string },
): boolean {
  const type = (notification.type || "").toUpperCase();
  const title = (notification.title || "").toLowerCase();
  return (
    type === "SYSTEM" ||
    type.startsWith("SYSTEM_") ||
    type === "MAINTENANCE" ||
    title.includes("system") ||
    title.includes("maintenance") ||
    title.includes("server")
  );
}

/**
 * Sorts notifications so that unread notifications are ALWAYS above read notifications,
 * no matter their priority or date.
 * Within the same read status, higher importance comes first, then newest first.
 */
export function sortNotificationsUnreadFirst(
  notifications: Notification[],
): Notification[] {
  return [...notifications].sort((a, b) => {
    // 1. Unread always above read, regardless of priority and date
    if (a.isRead !== b.isRead) {
      return a.isRead ? 1 : -1;
    }
    // 2. Higher importance first
    const weightDiff =
      getNotificationImportanceWeight(b.type) -
      getNotificationImportanceWeight(a.type);
    if (weightDiff !== 0) return weightDiff;
    // 3. Newest first
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });
}

/**
 * Resolves the in-app navigation path for a notification based on its `type`,
 * `related` entity reference, and the signed-in user's `role` (Reqs 117, 119, 120, 121).
 */
export function getNotificationTargetHref(
  notification: Notification,
  role?: Role,
): string | null {
  const { type, related } = notification;

  if (role === "STUDENT") {
    switch (type) {
      case "SWAP_REQUEST_OPEN":
      case "SWAP_COMPLETED":
        return MY_SWITCH_GROUPS_PATH;
      case "ADVISING_SCHEDULE_READY_FOR_REVIEW":
      case "SLOT_CHANGE_DECIDED":
      case "SCHEDULE_PROCESSED":
      case "SCHEDULE_REOPENED":
        return "/student/schedule";
      case "EXTRA_HOURS_DECIDED":
      case "PAYMENT_COMPLETED":
      case "CHARGE_DEFERRED":
        return MY_EXTRA_HOURS_PATH;
      case "REFUND_ISSUED":
        return MY_FINANCIALS_PATH;
      case "GRADUATION_PLAN_DECIDED":
        return MY_GRADUATION_PLAN_PATH;
      case "EXIT_EXAM_DECIDED":
        return MY_ACADEMIC_HISTORY_PATH;
      case "ROOM_REQUEST_DECIDED":
        return MY_ROOM_RESERVATION_PATH;
      default:
        break;
    }
  }

  if (role === "ADVISOR") {
    switch (type) {
      case "ADVISOR_STUDENT_ASSIGNED":
        if (related?.model === "USER" && related.id) {
          return advisingStudentDetailsPath(related.id);
        }
        return "/advisor/students";
      case "SLOT_CHANGE_SUBMITTED":
      case "SLOT_CHANGE_WITHDRAWN":
        if (related?.model === "SLOT_CHANGE_REQUEST" && related.id) {
          return slotChangeRequestPath("ADVISOR", related.id);
        }
        if (related?.model === "USER" && related.id) {
          return studentPagePath("ADVISOR", related.id, "schedule");
        }
        return "/advisor/students";
      case "ADVISING_DEADLINE_REMINDER":
        return "/advisor/students";
      default:
        break;
    }
  }

  if (role === "COORDINATOR") {
    switch (type) {
      case "MANDATORY_REMOVAL_ACTION_REQUIRED":
        return "/coordinator/removal-requests";
      case "EXTRA_HOURS_ACTION_REQUIRED":
        return COORDINATOR_EXTRA_HOURS_ROUTE;
      case "GRADUATION_PLAN_SUBMITTED":
        return COORDINATOR_GRADUATION_PLANS_PATH;
      case "EXIT_EXAM_ACTION_REQUIRED":
        return COORDINATOR_EXIT_EXAMS_PATH;
      case "ROOM_REQUEST_ACTION_REQUIRED":
        return COORDINATOR_ROOM_REQUESTS_PATH;
      case "FINANCIAL_REVERSAL_ACTION_REQUIRED":
        return COORDINATOR_EXTRA_HOURS_CHARGES_REQUESTS_PATH;
      case "SLOT_CHANGE_SUBMITTED":
      case "SLOT_CHANGE_WITHDRAWN":
        if (related?.model === "SLOT_CHANGE_REQUEST" && related.id) {
          return slotChangeRequestPath("COORDINATOR", related.id);
        }
        return "/coordinator/slot-changes";
      case "ADVISING_DEADLINE_REMINDER":
        return "/coordinator/students";
      default:
        break;
    }
  }

  if (role === "ADMINISTRATOR") {
    switch (type) {
      case "FINANCIAL_REVERSAL_ACTION_REQUIRED":
        return ADMIN_EXTRA_HOURS_CHARGES_REQUESTS_PATH;
      case "ADVISING_DEADLINE_REMINDER":
        return "/admin/students";
      default:
        break;
    }
  }

  return null;
}
