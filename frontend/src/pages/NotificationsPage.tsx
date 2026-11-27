import * as React from "react";
import { Check, BellOff } from "lucide-react";

import { Alert } from "@/components/Alert";
import { BackLink } from "@/components/BackLink";
import { IconLoader } from "@/components/IconLoader";
import { ListEmptyState } from "@/components/ListEmptyState";
import { ListPanel } from "@/components/ListPanel";
import { Pagination } from "@/components/Pagination";
import { NOTIFICATIONS_CHANGED } from "@/components/UnreadBadge";
import { Button } from "@/components/ui/button";
import {
  fetchNotifications,
  markAllNotificationsAsRead,
  markNotificationAsRead,
  NotificationRow,
  sortNotificationsUnreadFirst,
  type Notification,
  type NotificationPageMeta,
} from "@/features/notifications";
import { useAuth } from "@/hooks/useAuth";
import { useBackNavigation } from "@/hooks/useBackNavigation";
import { ROLE_HOME } from "@/lib/auth-types";
import { DEFAULT_LIST_PAGE_SIZE } from "@/lib/pagination";

export function NotificationsPage() {
  const { token, user } = useAuth();
  const goBack = useBackNavigation(user ? ROLE_HOME[user.role] : "/");
  const [page, setPage] = React.useState(1);
  const [pageSize, setPageSize] = React.useState(DEFAULT_LIST_PAGE_SIZE);
  const [busyAction, setBusyAction] = React.useState<string | null>(null);
  const [actionError, setActionError] = React.useState("");

  const [items, setItems] = React.useState<Notification[]>([]);
  const [meta, setMeta] = React.useState<NotificationPageMeta | null>(null);
  const [status, setStatus] = React.useState<"loading" | "error" | "ready">(
    "loading",
  );
  const [errorMessage, setErrorMessage] = React.useState("");

  const loadNotifications = React.useCallback(
    (p: number, ps: number) => {
      if (!token) return;
      fetchNotifications(token, p, ps, false)
        .then((res) => {
          setItems(sortNotificationsUnreadFirst(res.items || []));
          setMeta(res.meta);
          setErrorMessage("");
          setStatus("ready");
        })
        .catch((err: unknown) => {
          setErrorMessage(
            err instanceof Error
              ? err.message
              : "Failed to load notifications.",
          );
          setStatus("error");
        });
    },
    [token],
  );

  // Another page or page size shows the loading state until it arrives.
  const requested = `${page}:${pageSize}`;
  const [lastRequested, setLastRequested] = React.useState(requested);
  if (lastRequested !== requested) {
    setLastRequested(requested);
    setStatus("loading");
  }

  React.useEffect(() => {
    loadNotifications(page, pageSize);
  }, [loadNotifications, page, pageSize]);

  // Adjust page if out of bounds
  if (meta) {
    const pageCount = Math.max(1, Math.ceil(meta.total / meta.limit));
    const validPage = Math.min(Math.max(page, 1), pageCount);
    if (page !== validPage) setPage(validPage);
  }

  const handleMarkOneRead = async (id: string) => {
    if (!token) return;
    // Optimistic in-place update with unread always sorted above read
    setItems((prev) =>
      sortNotificationsUnreadFirst(
        prev.map((item) =>
          item._id === id ? { ...item, isRead: true } : item,
        ),
      ),
    );
    setBusyAction(id);
    setActionError("");
    try {
      await markNotificationAsRead(token, id);
      window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED));
    } catch (error: unknown) {
      // Revert on error
      setItems((prev) =>
        sortNotificationsUnreadFirst(
          prev.map((item) =>
            item._id === id ? { ...item, isRead: false } : item,
          ),
        ),
      );
      setActionError(
        error instanceof Error
          ? error.message
          : "Couldn't update notification. Please try again.",
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleMarkAllRead = async () => {
    if (!token) return;
    const previousItems = items;
    // Optimistic in-place update for all items
    setItems((prev) =>
      sortNotificationsUnreadFirst(
        prev.map((item) => ({ ...item, isRead: true })),
      ),
    );
    setBusyAction("all");
    setActionError("");
    try {
      await markAllNotificationsAsRead(token);
      window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED));
    } catch (error: unknown) {
      setItems(previousItems);
      setActionError(
        error instanceof Error
          ? error.message
          : "Couldn't update notifications. Please try again.",
      );
    } finally {
      setBusyAction(null);
    }
  };

  const hasUnread = items.some((item) => !item.isRead);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="mb-2">
            <BackLink onClick={goBack}>Back</BackLink>
          </div>
          <h1 className="font-heading text-3xl font-semibold">Notifications</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Stay updated on schedule changes, requests, payments, and advising
            reminders.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {status === "ready" && (meta?.total ?? 0) > 0 && hasUnread && (
            <Button
              type="button"
              variant="outline"
              disabled={busyAction !== null}
              onClick={() => void handleMarkAllRead()}
            >
              <Check aria-hidden="true" />
              Mark all as read
            </Button>
          )}
        </div>
      </header>

      {actionError && <Alert>{actionError}</Alert>}

      {status === "loading" && <IconLoader label="Loading notifications" />}

      {status === "error" && (
        <div className="flex flex-col items-start gap-3">
          <Alert>{errorMessage}</Alert>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setStatus("loading");
              loadNotifications(page, pageSize);
            }}
          >
            Try again
          </Button>
        </div>
      )}

      {status === "ready" &&
        meta &&
        (() => {
          const pageCount = Math.max(1, Math.ceil(meta.total / meta.limit));
          const currentPage = Math.min(Math.max(page, 1), pageCount);
          const isCorrectingPage = page !== currentPage;

          return (
            <ListPanel
              title="Notifications"
              isTitleVisible={false}
              className={
                items.length === 0 && !isCorrectingPage ? "flex-1" : undefined
              }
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
                <ListEmptyState
                  size="page"
                  icon={BellOff}
                  message="You don't have any notifications yet."
                />
              ) : (
                <ul className="divide-y divide-border">
                  {items.map((notification) => (
                    <NotificationRow
                      key={notification._id}
                      notification={notification}
                      role={user?.role}
                      busy={busyAction !== null}
                      onMarkRead={handleMarkOneRead}
                    />
                  ))}
                </ul>
              )}
            </ListPanel>
          );
        })()}
    </div>
  );
}
