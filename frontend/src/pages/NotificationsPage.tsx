import * as React from "react";
import { Check } from "lucide-react";

import { Alert } from "@/components/Alert";
import { ListEmptyState } from "@/components/ListEmptyState";
import { ListPanel } from "@/components/ListPanel";
import { Pagination } from "@/components/Pagination";
import { ResourceContent } from "@/components/ResourceContent";
import { NOTIFICATIONS_CHANGED } from "@/components/UnreadBadge";
import { Button } from "@/components/ui/button";
import {
  fetchNotifications,
  markAllNotificationsAsRead,
  markNotificationAsRead,
  NotificationRow,
} from "@/features/notifications";
import { useApiResource } from "@/hooks/useApiResource";
import { useAuth } from "@/hooks/useAuth";
import { DEFAULT_LIST_PAGE_SIZE } from "@/lib/pagination";

function loadNotifications(token: string, params: string) {
  const parsed = new URLSearchParams(params);
  const page = Number(parsed.get("page") || 1);
  const pageSize = Number(parsed.get("limit") || DEFAULT_LIST_PAGE_SIZE);
  const unreadOnly = parsed.get("unreadOnly") === "true";
  return fetchNotifications(token, page, pageSize, unreadOnly);
}

export function NotificationsPage() {
  const { token, user } = useAuth();
  const [page, setPage] = React.useState(1);
  const [pageSize, setPageSize] = React.useState(DEFAULT_LIST_PAGE_SIZE);
  const [unreadOnly, setUnreadOnly] = React.useState(false);
  const [busyAction, setBusyAction] = React.useState<string | null>(null);
  const [actionError, setActionError] = React.useState("");

  const queryKey = `page=${page}&limit=${pageSize}&unreadOnly=${unreadOnly}`;
  const resource = useApiResource(loadNotifications, queryKey);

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
          <p className="mt-1 text-sm text-muted-foreground">
            Stay updated on schedule changes, requests, payments, and advising
            reminders.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Filter notifications"
            className="inline-flex rounded-full border border-border bg-card p-1"
          >
            <Button
              type="button"
              variant={unreadOnly ? "ghost" : "default"}
              size="sm"
              className="h-7 rounded-full px-3 text-xs"
              onClick={() => {
                setUnreadOnly(false);
                setPage(1);
              }}
            >
              All
            </Button>
            <Button
              type="button"
              variant={unreadOnly ? "default" : "ghost"}
              size="sm"
              className="h-7 rounded-full px-3 text-xs"
              onClick={() => {
                setUnreadOnly(true);
                setPage(1);
              }}
            >
              Unread only
            </Button>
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
        </div>
      </header>

      {actionError && <Alert>{actionError}</Alert>}

      <ResourceContent
        state={resource.state}
        onRetry={resource.reload}
        loadingLabel="Loading notifications"
      >
        {({ items, meta }) =>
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
                  <ListEmptyState
                    message={
                      unreadOnly
                        ? "You don't have any unread notifications."
                        : "You don't have any notifications yet."
                    }
                  />
                ) : (
                  <ul className="divide-y divide-border px-5">
                    {items.map((notification) => (
                      <NotificationRow
                        key={notification._id}
                        notification={notification}
                        role={user?.role}
                        busy={busyAction !== null}
                        onMarkRead={(id) =>
                          runAction(id, (authToken) =>
                            markNotificationAsRead(authToken, id),
                          )
                        }
                      />
                    ))}
                  </ul>
                )}
              </ListPanel>
            );
          })()
        }
      </ResourceContent>
    </div>
  );
}
