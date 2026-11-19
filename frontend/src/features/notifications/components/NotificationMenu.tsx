import { Popover } from "@base-ui/react/popover";
import { ArrowRight, Bell, Check, ExternalLink } from "lucide-react";
import * as React from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { toast } from "sonner";

import { NOTIFICATIONS_CHANGED } from "@/components/UnreadBadge";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { NOTIFICATIONS_ROUTE } from "@/lib/navigation";
import { getNotificationPopupsEnabled } from "@/lib/preferences";
import {
  getLastLogout,
  hasBeenToastedInSession,
  markAsToastedInSession,
} from "@/lib/session";
import { cn } from "@/lib/utils";

import {
  fetchNotifications,
  markAllNotificationsAsRead,
  markNotificationAsRead,
} from "../api";
import {
  getNotificationImportance,
  getNotificationImportanceWeight,
  getNotificationTypeBadge,
} from "../labels";
import type { Notification } from "../types";
import { getNotificationTargetHref } from "../utils";

export { NOTIFICATIONS_CHANGED };
const POLL_MS = 60_000;

interface NotificationMenuProps {
  /** Which side the dropdown popover opens on ("right" for sidebar, "bottom" for header). */
  side?: "right" | "bottom";
  className?: string;
}

/**
 * Notification bell button placed next to the theme (SettingsMenu) button.
 * Opens a popover displaying the top 5 unread notifications sorted by importance.
 * Hidden specifically on the /notifications page.
 */
export function NotificationMenu({
  side = "bottom",
  className,
}: NotificationMenuProps) {
  const { user, token } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = React.useState(false);
  const [unreadNotifications, setUnreadNotifications] = React.useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = React.useState(0);
  const [isLoading, setIsLoading] = React.useState(false);
  const [markingAll, setMarkingAll] = React.useState(false);
  const [busyItem, setBusyItem] = React.useState<string | null>(null);

  const hasLoadedOnce = React.useRef(false);

  const loadNotifications = React.useCallback(async () => {
    if (!token) return;
    try {
      if (!hasLoadedOnce.current) {
        setIsLoading(true);
      }
      const res = await fetchNotifications(token, 1, 30, true);
      hasLoadedOnce.current = true;
      const items = res.items || [];
      const total = res.meta?.total ?? items.length;
      setUnreadCount(total);

      // Sort by importance descending, then newest first
      const sorted = [...items].sort((a, b) => {
        const weightDiff =
          getNotificationImportanceWeight(b.type) -
          getNotificationImportanceWeight(a.type);
        if (weightDiff !== 0) return weightDiff;
        return (
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
      });

      setUnreadNotifications(sorted);

      // Offline high-importance notifications toast
      if (user?.id && getNotificationPopupsEnabled()) {
        const lastLogout = getLastLogout(user.id);
        const offlineHighImportance = sorted.filter((n) => {
          if (getNotificationImportance(n.type) !== "HIGH") return false;
          if (n.isRead) return false;
          if (hasBeenToastedInSession(user.id, n._id)) return false;

          if (lastLogout) {
            return new Date(n.createdAt) >= lastLogout;
          }
          return true;
        });

        offlineHighImportance.slice(0, 3).forEach((n) => {
          markAsToastedInSession(user.id, n._id);
          const targetHref = getNotificationTargetHref(n, user.role);

          toast.warning(n.title, {
            description: n.message,
            duration: 8000,
            action: targetHref
              ? {
                  label: "View",
                  onClick: () => {
                    navigate(targetHref);
                  },
                }
              : undefined,
          });
        });
      }
    } catch {
      // Non-blocking
    } finally {
      setIsLoading(false);
    }
  }, [token, user?.id, user?.role, navigate]);

  React.useEffect(() => {
    void loadNotifications();
    const interval = setInterval(loadNotifications, POLL_MS);
    window.addEventListener(NOTIFICATIONS_CHANGED, loadNotifications);

    return () => {
      clearInterval(interval);
      window.removeEventListener(NOTIFICATIONS_CHANGED, loadNotifications);
    };
  }, [loadNotifications]);

  const handleMarkRead = async (id: string) => {
    if (!token) return;
    setBusyItem(id);
    // Optimistic update: instantly remove from unread and reduce count
    setUnreadNotifications((prev) => prev.filter((n) => n._id !== id));
    setUnreadCount((c) => Math.max(0, c - 1));
    try {
      await markNotificationAsRead(token, id);
      window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED));
    } catch {
      void loadNotifications();
    } finally {
      setBusyItem(null);
    }
  };

  const handleMarkAllRead = async () => {
    if (!token) return;
    setMarkingAll(true);
    const prevNotifications = unreadNotifications;
    const prevCount = unreadCount;
    // Optimistic update: instantly clear unread state
    setUnreadNotifications([]);
    setUnreadCount(0);
    try {
      await markAllNotificationsAsRead(token);
      window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED));
    } catch {
      setUnreadNotifications(prevNotifications);
      setUnreadCount(prevCount);
    } finally {
      setMarkingAll(false);
    }
  };

  const handleOpenItem = (notification: Notification) => {
    const targetHref = getNotificationTargetHref(notification, user?.role);
    setIsOpen(false);
    if (!notification.isRead && token) {
      void handleMarkRead(notification._id);
    }
    if (targetHref) {
      navigate(targetHref);
    } else {
      navigate(NOTIFICATIONS_ROUTE);
    }
  };

  // Do not render the notifications button on the notifications page specifically
  if (pathname === NOTIFICATIONS_ROUTE) {
    return null;
  }

  const topFourUnread = unreadNotifications.slice(0, 4);

  return (
    <Popover.Root open={isOpen} onOpenChange={setIsOpen}>
      <Popover.Trigger
        render={
          <Button
            variant="outline"
            size="icon"
            aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ""}`}
            className={cn("relative", className)}
          />
        }
      >
        <Bell className="size-5" />
        {unreadCount > 0 && (
          <span
            aria-label={`${unreadCount} unread notifications`}
            className="absolute -top-1 -right-1 flex min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] leading-4 font-semibold text-white shadow-xs"
          >
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner
          side={side}
          align="end"
          sideOffset={8}
          className="z-50"
        >
          <Popover.Popup className="w-[calc(100vw-2rem)] sm:w-[28rem] md:w-[32rem] max-w-[32rem] rounded-2xl border border-border bg-popover p-4 text-popover-foreground shadow-xl outline-none">
            <div className="flex items-center justify-between border-b border-border/60 pb-3">
              <div className="flex items-center gap-2">
                <Popover.Title className="font-heading text-base font-semibold">
                  Notifications
                </Popover.Title>
                {unreadCount > 0 && (
                  <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
                    {unreadCount} unread
                  </span>
                )}
              </div>
              {unreadCount > 0 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={markingAll}
                  onClick={() => void handleMarkAllRead()}
                  className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
                >
                  <Check className="size-3.5 mr-1" />
                  Mark all read
                </Button>
              )}
            </div>

            <div className="py-2">
              {isLoading && unreadNotifications.length === 0 ? (
                <div className="min-h-[105px] flex items-center justify-center py-6 text-center text-sm text-muted-foreground">
                  Loading unread notifications…
                </div>
              ) : topFourUnread.length === 0 ? (
                <div className="min-h-[105px] flex flex-col items-center justify-center py-6 text-center">
                  <p className="text-sm font-medium text-foreground">
                    You&apos;re all caught up!
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    No unread notifications at the moment.
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-border/60 min-h-[105px] -mx-1 px-1">
                  {topFourUnread.map((n) => {
                    const badge = getNotificationTypeBadge(n.type);
                    const importance = getNotificationImportance(n.type);
                    const targetHref = getNotificationTargetHref(n, user?.role);
                    const isBusy = busyItem === n._id;

                    return (
                      <li
                        key={n._id}
                        className="group relative flex flex-col gap-1 py-2.5 hover:bg-muted/40 rounded-xl px-3 transition-colors cursor-pointer"
                        onClick={() => void handleOpenItem(n)}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="size-2 shrink-0 rounded-full bg-primary" />
                            <span
                              className={cn(
                                "rounded-full px-2 py-0.5 text-[11px] font-medium leading-none",
                                badge.badgeClass,
                              )}
                            >
                              {badge.label}
                            </span>
                            {importance === "HIGH" && (
                              <span className="rounded-full bg-pill-urgent px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-pill-urgent-foreground">
                                High
                              </span>
                            )}
                          </div>
                          <span className="text-[10px] text-muted-foreground whitespace-nowrap">
                            {new Date(n.createdAt).toLocaleDateString("en-GB", {
                              day: "numeric",
                              month: "short",
                            })}
                          </span>
                        </div>

                        <p className="text-sm font-semibold text-foreground line-clamp-1">
                          {n.title}
                        </p>
                        <p className="text-xs text-muted-foreground line-clamp-2">
                          {n.message}
                        </p>

                        <div className="mt-0.5 flex items-center justify-between">
                          <span className="text-[11px] font-medium text-primary inline-flex items-center gap-1 group-hover:underline">
                            {targetHref ? "View details" : "Open"}
                            <ArrowRight className="size-3 transition-transform group-hover:translate-x-0.5" />
                          </span>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            disabled={isBusy}
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleMarkRead(n._id);
                            }}
                            className="h-6 px-2 text-[11px] text-muted-foreground hover:text-foreground"
                          >
                            Mark read
                          </Button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <div className="border-t border-border/60 pt-3">
              <Button
                variant="outline"
                size="sm"
                className="w-full justify-center text-xs"
                render={
                  <Link
                    to={NOTIFICATIONS_ROUTE}
                    onClick={() => setIsOpen(false)}
                  />
                }
              >
                View all notifications
                <ExternalLink className="size-3.5 ml-1.5" />
              </Button>
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
