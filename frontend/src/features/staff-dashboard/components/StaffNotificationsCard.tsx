import { ArrowRight, Bell, BellOff, ChevronRight } from "lucide-react";
import { Link } from "react-router";

import { Alert } from "@/components/Alert";
import { IconLoader } from "@/components/IconLoader";
import { ListEmptyState } from "@/components/ListEmptyState";
import { Button } from "@/components/ui/button";
import {
  fetchNotifications,
  getNotificationTargetHref,
  sortNotificationsUnreadFirst,
  type Notification,
} from "@/features/notifications";
import { useApiResource } from "@/hooks/useApiResource";
import { useAuth } from "@/hooks/useAuth";
import { formatShortDate } from "@/lib/dateTime";
import { NOTIFICATIONS_ROUTE } from "@/lib/navigation";
import { cn } from "@/lib/utils";
import { FROM_DASHBOARD } from "@/lib/dashboardOrigin";

const loadStaffNotifications = (token: string) =>
  fetchNotifications(token, 1, 4);

interface StaffNotificationsCardProps {
  variant?: "queue" | "compact";
  className?: string;
}

/**
 * Notifications card for staff dashboards: `"queue"` matches WorkActionCard,
 * while `"compact"` mirrors the lightweight student NotificationsCard.
 */
export function StaffNotificationsCard({
  variant = "queue",
  className,
}: StaffNotificationsCardProps) {
  const { user } = useAuth();
  const { state, reload } = useApiResource(loadStaffNotifications);

  const isCompact = variant === "compact";
  const maxItems = isCompact ? 3 : 4;
  const items: Notification[] =
    state.status === "ready"
      ? sortNotificationsUnreadFirst(state.data.items).slice(0, maxItems)
      : [];
  const unreadCount = items.filter((n) => !n.isRead).length;
  const isLoading = state.status === "loading";

  if (isCompact) {
    return (
      <section
        aria-label="Notifications"
        className={cn(
          "flex min-h-0 flex-col rounded-2xl border border-border bg-card p-5 text-card-foreground",
          className,
        )}
      >
        <header className="mb-3 flex shrink-0 items-center justify-between gap-2">
          <h2 className="font-heading text-lg font-semibold text-foreground">
            Notifications
          </h2>
          {!isLoading && unreadCount > 0 && (
            <span className="rounded-full bg-pill-urgent px-2.5 py-0.5 text-xs font-semibold text-pill-urgent-foreground tabular-nums">
              {unreadCount} unread
            </span>
          )}
        </header>

        {isLoading && (
          <div className="flex flex-1 items-center justify-center py-2">
            <IconLoader label="Loading notifications" size="sm" />
          </div>
        )}

        {state.status === "error" && (
          <div className="flex flex-col items-start gap-2">
            <Alert>{state.message}</Alert>
            <Button variant="outline" size="sm" onClick={reload}>
              Try again
            </Button>
          </div>
        )}

        {state.status === "ready" && items.length === 0 && (
          <ListEmptyState
            size="compact"
            icon={BellOff}
            message="No notifications yet."
            className="m-0 flex-1 py-2"
          />
        )}

        {state.status === "ready" && items.length > 0 && (
          <ul className="flex flex-1 flex-col justify-center gap-2.5">
            {items.map((notification) => {
              const target =
                getNotificationTargetHref(notification, user?.role) ??
                NOTIFICATIONS_ROUTE;
              return (
                <li key={notification._id}>
                  <Link
                    to={target}
                    state={FROM_DASHBOARD}
                    className="group flex items-start gap-2.5 rounded-container px-1 py-0.5 transition-colors hover:bg-accent/40"
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        "mt-1.5 size-2 shrink-0 rotate-45",
                        notification.isRead ? "bg-course-1" : "bg-pill-urgent",
                      )}
                    />
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate text-sm font-semibold text-foreground group-hover:underline">
                        {notification.title}
                        {!notification.isRead && (
                          <span className="sr-only"> (unread)</span>
                        )}
                      </span>
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {formatShortDate(notification.createdAt)}
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}

        <Link
          to={NOTIFICATIONS_ROUTE}
          state={FROM_DASHBOARD}
          className="mt-auto inline-flex items-center gap-1 pt-2.5 text-sm font-semibold text-primary underline-offset-4 hover:underline"
        >
          See all notifications
          <ArrowRight className="size-3.5 shrink-0" aria-hidden="true" />
        </Link>
      </section>
    );
  }

  return (
    <section
      aria-label="Recent notifications"
      className={cn(
        "flex min-h-[16.5rem] flex-col justify-between gap-4 rounded-2xl border border-border bg-card p-5 text-card-foreground sm:p-6",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <div
            className={cn(
              "mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl",
              unreadCount > 0 && !isLoading
                ? "bg-primary text-primary-foreground"
                : "bg-secondary text-secondary-foreground",
            )}
          >
            <Bell className="size-4.5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 className="truncate font-heading text-lg leading-snug font-semibold text-foreground">
              Notifications
            </h2>
            <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">
              Recent updates and deadline reminders
            </p>
          </div>
        </div>

        <span
          className={cn(
            "inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap tabular-nums",
            isLoading
              ? "bg-pill text-muted-foreground"
              : unreadCount > 0
                ? "bg-pill-urgent text-pill-urgent-foreground"
                : "bg-pill text-muted-foreground",
          )}
        >
          {isLoading
            ? "…"
            : unreadCount > 0
              ? `${unreadCount} unread`
              : "All read"}
        </span>
      </div>

      <div className="flex min-h-0 flex-1 flex-col justify-center">
        {isLoading && (
          <div className="flex items-center justify-center py-6">
            <IconLoader label="Loading notifications" size="sm" />
          </div>
        )}

        {state.status === "error" && (
          <div className="flex flex-col items-start gap-3">
            <Alert>{state.message}</Alert>
            <Button variant="outline" size="sm" onClick={reload}>
              Try again
            </Button>
          </div>
        )}

        {state.status === "ready" && items.length === 0 && (
          <ListEmptyState
            size="compact"
            icon={BellOff}
            message="No notifications yet."
            className="m-0 flex-1 rounded-xl bg-background/40 py-6"
          />
        )}

        {state.status === "ready" && items.length > 0 && (
          <ul className="divide-y divide-border/70 overflow-hidden rounded-xl border border-border/70 bg-background/40">
            {items.map((notification) => {
              const target =
                getNotificationTargetHref(notification, user?.role) ??
                NOTIFICATIONS_ROUTE;
              return (
                <li key={notification._id}>
                  <Link
                    to={target}
                    state={FROM_DASHBOARD}
                    className="group flex w-full items-center justify-between gap-3 px-3.5 py-2.5 transition-colors outline-none hover:bg-accent/50 focus-visible:bg-accent/50"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        aria-hidden="true"
                        className={cn(
                          "size-2 shrink-0 rotate-45",
                          notification.isRead
                            ? "bg-muted-foreground/40"
                            : "bg-pill-urgent",
                        )}
                      />
                      <div className="flex min-w-0 flex-col">
                        <span className="truncate text-sm font-semibold text-foreground">
                          {notification.title}
                        </span>
                        <span className="truncate text-xs text-muted-foreground tabular-nums">
                          {formatShortDate(notification.createdAt)}
                        </span>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      {!notification.isRead && (
                        <span className="rounded-control bg-pill-urgent px-2 py-0.5 text-[11px] font-semibold text-pill-urgent-foreground">
                          New
                        </span>
                      )}
                      <ChevronRight
                        className="size-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="flex items-center justify-end pt-0.5">
        <Link
          to={NOTIFICATIONS_ROUTE}
          state={FROM_DASHBOARD}
          className="inline-flex items-center gap-1 text-sm font-semibold text-primary underline-offset-4 hover:underline focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-ring"
        >
          See all notifications
          <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}
