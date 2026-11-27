import { BellOff } from "lucide-react";
import { Link } from "react-router";

import { ListEmptyState } from "@/components/ListEmptyState";
import { fetchNotifications } from "@/features/notifications";
import { useApiResource } from "@/hooks/useApiResource";
import { formatShortDate } from "@/lib/dateTime";
import { cn } from "@/lib/utils";

import { ResourceCard } from "./ResourceCard";
import { FROM_DASHBOARD } from "@/lib/dashboardOrigin";

const loadRecent = (token: string) => fetchNotifications(token, 1, 3);

/** The student's latest notifications. */
export function NotificationsCard() {
  const { state, reload } = useApiResource(loadRecent);

  return (
    <ResourceCard title="Notifications" state={state} onRetry={reload}>
      {({ items }) => (
        <>
          {items.length === 0 && (
            <ListEmptyState
              size="compact"
              icon={BellOff}
              message="No notifications yet."
              className="m-0 flex-1 py-2"
            />
          )}
          <ul className="flex flex-col gap-4">
            {items.map((notification) => (
              <li key={notification._id} className="flex gap-3">
                <span
                  aria-hidden="true"
                  className={cn(
                    "mt-1.5 size-2.5 shrink-0 rotate-45",
                    notification.isRead ? "bg-course-1" : "bg-pill-urgent",
                  )}
                />
                <span className="flex min-w-0 flex-col">
                  <span className="text-sm font-semibold">
                    {notification.title}
                    {!notification.isRead && (
                      <span className="sr-only"> (unread)</span>
                    )}
                  </span>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {formatShortDate(notification.createdAt)}
                  </span>
                </span>
              </li>
            ))}
          </ul>
          <Link
            to="/notifications"
            state={FROM_DASHBOARD}
            className="mt-auto pt-4 text-sm font-semibold underline-offset-4 hover:underline"
          >
            See all notifications
          </Link>
        </>
      )}
    </ResourceCard>
  );
}
