import * as React from "react";
import { Bell } from "lucide-react";
import { useLocation, useNavigate } from "react-router";
import { toast } from "sonner";

import { NOTIFICATIONS_CHANGED } from "@/components/UnreadBadge";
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
} from "../labels";
import type { Notification } from "../types";
import {
  getNotificationTargetHref,
  sortNotificationsUnreadFirst,
} from "../utils";
import { NotificationOverlay } from "./NotificationOverlay";

export { NOTIFICATIONS_CHANGED };
const POLL_MS = 60_000;

/**
 * Top-right non-invasive corner bell button present on every screen.
 * Toggles a miniwindow overlay showing the top 4 unread notifications sorted by importance.
 * Also monitors for offline high-importance notifications and surfaces a toast once per session.
 */
export function NotificationCornerBell() {
  const { user, token } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = React.useState(false);
  const [unreadNotifications, setUnreadNotifications] = React.useState<
    Notification[]
  >([]);
  const [unreadCount, setUnreadCount] = React.useState(0);
  const [isLoading, setIsLoading] = React.useState(true);
  const containerRef = React.useRef<HTMLDivElement>(null);
  const hasLoadedOnce = React.useRef(false);

  // Load and sort unread notifications
  const loadNotifications = React.useCallback(async () => {
    if (!token || !user) return;
    try {
      if (!hasLoadedOnce.current) {
        setIsLoading(true);
      }
      const res = await fetchNotifications(token, 1, 30, true);
      hasLoadedOnce.current = true;
      const items = res.items || [];
      const total = res.meta?.total ?? items.length;
      setUnreadCount(total);

      // Sort with unread always above read, regardless of priority and date
      const sorted = sortNotificationsUnreadFirst(items);
      setUnreadNotifications(sorted);

      // Requirement 3: Check for high-importance notifications received while logged out
      if (user?.id && getNotificationPopupsEnabled()) {
        const lastLogout = getLastLogout(user.id);
        const offlineHighImportance = sorted.filter((n) => {
          if (getNotificationImportance(n.type) !== "HIGH") return false;
          if (n.isRead) return false;
          if (hasBeenToastedInSession(user.id, n._id)) return false;

          // Received while user was offline (after last logout, or unread high importance)
          if (lastLogout) {
            return new Date(n.createdAt) >= lastLogout;
          }
          return true;
        });

        setUnreadNotifications(sorted);

        // Requirement 3: Check for high-importance notifications received while logged out
        if (user?.id && getNotificationPopupsEnabled()) {
          const lastLogout = getLastLogout(user.id);
          const offlineHighImportance = sorted.filter((n) => {
            if (getNotificationImportance(n.type) !== "HIGH") return false;
            if (n.isRead) return false;
            if (hasBeenToastedInSession(user.id, n._id)) return false;

            // Received while user was offline (after last logout, or unread high importance)
            if (lastLogout) {
              return new Date(n.createdAt) >= lastLogout;
            }
            return true;
          });

          // Trigger toast for up to 3 offline high-importance notifications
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
      })
      .catch(() => {
        // Background poll failure is non-blocking
      })
      .finally(() => {
        setIsLoading(false);
      });
  }, [token, user, navigate]);

  React.useEffect(() => {
    void loadNotifications();
    const interval = setInterval(loadNotifications, POLL_MS);
    window.addEventListener(NOTIFICATIONS_CHANGED, loadNotifications);

    return () => {
      clearInterval(interval);
      window.removeEventListener(NOTIFICATIONS_CHANGED, loadNotifications);
    };
  }, [loadNotifications]);

  // Handle outside click & Escape key to close the overlay
  React.useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsOpen(false);
      }
    };

    const handleClickOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handleClickOutside);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  const handleMarkRead = async (id: string) => {
    if (!token) return;
    setUnreadNotifications((prev) => prev.filter((n) => n._id !== id));
    setUnreadCount((c) => Math.max(0, c - 1));
    try {
      await markNotificationAsRead(token, id);
      window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED));
    } catch {
      void loadNotifications();
    }
  };

  const handleMarkAllRead = async () => {
    if (!token) return;
    const prevNotifications = unreadNotifications;
    const prevCount = unreadCount;
    setUnreadNotifications([]);
    setUnreadCount(0);
    try {
      await markAllNotificationsAsRead(token);
      window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED));
    } catch {
      setUnreadNotifications(prevNotifications);
      setUnreadCount(prevCount);
    }
  };

  // Top 4 unread notifications
  const topFourUnread = unreadNotifications.slice(0, 4);

  // Do not render the notifications corner button if not signed in, or on the notifications page specifically
  if (!user || !token || pathname === NOTIFICATIONS_ROUTE) {
    return null;
  }

  return (
    <div
      ref={containerRef}
      className="fixed top-3.5 right-3.5 sm:top-5 sm:right-6 md:top-6 md:right-8 z-40 print:hidden"
    >
      <button
        type="button"
        aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ""}`}
        aria-expanded={isOpen}
        onClick={() => setIsOpen((open) => !open)}
        className={cn(
          "relative flex size-10 items-center justify-center rounded-xl border border-border/80 bg-card/90 shadow-sm backdrop-blur-md transition-colors outline-none",
          "hover:bg-muted text-foreground focus-visible:ring-3 focus-visible:ring-ring/50",
          isOpen && "bg-muted ring-2 ring-primary/40",
        )}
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
      </button>

      <NotificationOverlay
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        unreadNotifications={topFourUnread}
        unreadCount={unreadCount}
        onMarkRead={handleMarkRead}
        onMarkAllRead={handleMarkAllRead}
        isLoading={isLoading}
      />
    </div>
  );
}
