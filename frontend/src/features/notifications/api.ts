import { apiRequest, apiRequestPage, type PageMeta } from "@/lib/api";

export interface Notification {
  _id: string;
  type: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export interface NotificationPageMeta extends PageMeta {
  unreadOnly: boolean;
}

export function fetchNotifications(
  token: string,
  page: number,
  pageSize = 20,
  unreadOnly = false,
) {
  return apiRequestPage<Notification, NotificationPageMeta>(
    `/notifications?page=${page}&limit=${pageSize}${unreadOnly ? "&unreadOnly=true" : ""}`,
    { token },
  );
}

export function markNotificationAsRead(token: string, notificationId: string) {
  return apiRequest<Notification>(
    `/notifications/${encodeURIComponent(notificationId)}/read`,
    { method: "PATCH", token },
  );
}

export function markAllNotificationsAsRead(token: string) {
  return apiRequest<{ updatedCount: number }>("/notifications/read-all", {
    method: "PATCH",
    token,
  });
}
