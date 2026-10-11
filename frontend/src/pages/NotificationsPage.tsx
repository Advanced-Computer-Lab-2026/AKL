import * as React from "react";
import { Bell, Check } from "lucide-react";

import { Alert } from "@/components/Alert";
import { ListEmptyState } from "@/components/ListEmptyState";
import { ListPanel } from "@/components/ListPanel";
import { Pagination } from "@/components/Pagination";
import { NOTIFICATIONS_CHANGED } from "@/components/UnreadBadge";
import { ResourceContent } from "@/components/ResourceContent";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useApiResource } from "@/hooks/useApiResource";
import {
  fetchNotifications,
  markAllNotificationsAsRead,
  markNotificationAsRead,
} from "@/features/notifications/api";
import type { Notification } from "@/features/notifications/api";
import { DEFAULT_LIST_PAGE_SIZE } from "@/lib/pagination";

export function NotificationsPage() {
  const { token } = useAuth();
  const [page, setPage] = React.useState(1);
  const [pageSize, setPageSize] = React.useState(DEFAULT_LIST_PAGE_SIZE);
  const [busyAction, setBusyAction] = React.useState<string | null>(null);
  const [actionError, setActionError] = React.useState("");
  const resource = useApiResource(fetchNotifications, page, pageSize);

  React.useEffect(() => {
    if (resource.state.status !== "ready") return;

    const { meta } = resource.state.data;
    const pageCount = Math.max(1, Math.ceil(meta.total / meta.limit));
    const validPage = Math.min(Math.max(page, 1), pageCount);

    if (page !== validPage) setPage(validPage);
  }, [page, resource.state]);

  const runAction = async (
    actionId: string,
    action: (authToken: string) => Promise<unknown>,
  ) => {
    if (!token) return;
    setBusyAction(actionId);
    setActionError("");
    try {
      await action(token);
      resource.reload();
      window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED));
    } catch (error: unknown) {
      setActionError(
        error instanceof Error
          ? error.message
          : "Couldn't update notifications. Please try again.",
      );
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div className="flex min-h-0 flex-col gap-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-3xl font-semibold">Notifications</h1>
          <p className="mt-1 text-sm text-muted-foreground"></p>
        </div>
        {resource.state.status === "ready" &&
          resource.state.data.meta.total > 0 && (
            <Button
              variant="outline"
              disabled={busyAction !== null}
              onClick={() => void runAction("all", markAllNotificationsAsRead)}
            >
              <Check aria-hidden="true" />
              Mark all as read
            </Button>
          )}
      </header>

      {actionError && <Alert>{actionError}</Alert>}

      <ResourceContent
        state={resource.state}
        onRetry={resource.reload}
        loadingLabel="Loading notifications"
      >
        {({ items, meta }) => (
          (() => {
            const pageCount = Math.max(1, Math.ceil(meta.total / meta.limit));
            const currentPage = Math.min(Math.max(page, 1), pageCount);
            const isCorrectingPage = page !== currentPage;

            return (
              <ListPanel
                title="Notifications"
                isTitleVisible={false}
                description={`${meta.total} ${
                  meta.total === 1 ? "notification" : "notifications"
                }`}
                isBusy={busyAction !== null || isCorrectingPage}
                footer={
                  meta.total > 0 ? (
                    <Pagination
                      meta={{ ...meta, page: currentPage }}
                      onPageChange={setPage}
                      onPageSizeChange={(nextPageSize) => {
                        setPageSize(nextPageSize);
                        setPage(1);
                      }}
                    />
                  ) : undefined
                }
              >
                {items.length === 0 && !isCorrectingPage ? (
                  <ListEmptyState message="You don't have any notifications yet." />
                ) : (
                  <ul className="divide-y divide-border">
                    {items.map((notification) => (
                      <NotificationItem
                        key={notification._id}
                        notification={notification}
                        isBusy={busyAction !== null}
                        onMarkRead={() =>
                          void runAction(notification._id, (authToken) =>
                            markNotificationAsRead(authToken, notification._id),
                          )
                        }
                      />
                    ))}
                  </ul>
                )}
              </ListPanel>
            );
          })()
        )}
      </ResourceContent>
    </div>
  );
}

function NotificationItem({
  notification,
  isBusy,
  onMarkRead,
}: {
  notification: Notification;
  isBusy: boolean;
  onMarkRead: () => void;
}) {
  return (
    <li
      className={`flex flex-wrap items-start justify-between gap-4 px-5 py-4 ${
        notification.isRead ? "" : "bg-primary/5"
      }`}
    >
      <div className="flex min-w-0 gap-3">
        <Bell
          aria-hidden="true"
          className={`mt-1 size-4 shrink-0 ${
            notification.isRead ? "text-muted-foreground" : "text-primary"
          }`}
        />
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-semibold">{notification.title}</h2>
            {!notification.isRead && (
              <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold whitespace-nowrap text-primary">
                Unread
              </span>
            )}
          </div>
          <p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">
            {notification.message}
          </p>
          <p className="mt-2 text-xs text-muted-foreground">
            {new Date(notification.createdAt).toLocaleString()}
          </p>
        </div>
      </div>
      {!notification.isRead && (
        <Button
          variant="ghost"
          size="sm"
          disabled={isBusy}
          onClick={onMarkRead}
        >
          Mark as read
        </Button>
      )}
    </li>
  );
}
