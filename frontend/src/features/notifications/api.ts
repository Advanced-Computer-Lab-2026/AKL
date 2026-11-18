import { apiRequest, apiRequestPage } from "@/lib/api";

import type {
  Notification,
  NotificationPageMeta,
  NotificationType,
  RelatedEntity,
  RelatedModel,
} from "./types";

export type {
  Notification,
  NotificationPageMeta,
  NotificationType,
  RelatedEntity,
  RelatedModel,
};

export function fetchNotifications(
  token: string,
  page: number,
  pageSize: number,
  unreadOnly = false,
) {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(pageSize),
  });
  if (unreadOnly) params.set("unreadOnly", "true");
  return apiRequestPage<Notification, NotificationPageMeta>(
    `/notifications?${params}`,
    { token },
  );
}

export function markNotificationAsRead(token: string, id: string) {
  return apiRequest<Notification>(
    `/notifications/${encodeURIComponent(id)}/read`,
    { method: "PATCH", token },
  );
}

export function markAllNotificationsAsRead(token: string) {
  return apiRequest<{ updatedCount: number }>("/notifications/read-all", {
    method: "PATCH",
    token,
  });
}
