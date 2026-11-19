import * as React from "react";
import { ArrowRight, Check, ExternalLink } from "lucide-react";
import { Link, useNavigate } from "react-router";

import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { NOTIFICATIONS_ROUTE } from "@/lib/navigation";
import { cn } from "@/lib/utils";

import {
  getNotificationImportance,
  getNotificationTypeBadge,
} from "../labels";
import type { Notification } from "../types";
import { getNotificationTargetHref } from "../utils";

interface NotificationOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  unreadNotifications: Notification[];
  unreadCount: number;
  onMarkRead: (id: string) => Promise<void>;
  onMarkAllRead: () => Promise<void>;
  isLoading?: boolean;
}

export function NotificationOverlay({
  isOpen,
  onClose,
  unreadNotifications,
  unreadCount,
  onMarkRead,
  onMarkAllRead,
  isLoading = false,
}: NotificationOverlayProps) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [markingAll, setMarkingAll] = React.useState(false);
  const [busyItem, setBusyItem] = React.useState<string | null>(null);

  if (!isOpen) return null;

  const handleOpenItem = (notification: Notification) => {
    const targetHref = getNotificationTargetHref(notification, user?.role);
    onClose();
    if (!notification.isRead) {
      void onMarkRead(notification._id);
    }
    if (targetHref) {
      navigate(targetHref);
    } else {
      navigate(NOTIFICATIONS_ROUTE);
    }
  };

  const handleMarkAll = async () => {
    setMarkingAll(true);
    try {
      await onMarkAllRead();
    } finally {
      setMarkingAll(false);
    }
  };

  const topFourUnread = unreadNotifications.slice(0, 4);

  return (
    <div
      role="dialog"
      aria-label="Unread notifications"
      className="absolute right-0 top-full mt-2 w-[calc(100vw-2rem)] sm:w-[28rem] md:w-[32rem] max-w-[32rem] rounded-2xl border border-border bg-card p-4 shadow-xl z-50 text-card-foreground animate-in fade-in zoom-in-95"
    >
      <div className="flex items-center justify-between border-b border-border/60 pb-3">
        <div className="flex items-center gap-2">
          <h2 className="font-heading text-base font-semibold">Notifications</h2>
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
            onClick={() => void handleMarkAll()}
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
            <p className="text-sm font-medium text-foreground">You&apos;re all caught up!</p>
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
                  className={cn(
                    "group relative flex flex-col gap-1 py-2.5 hover:bg-muted/40 transition-colors cursor-pointer",
                    "border-l-4 pl-2.5 pr-3 rounded-r-xl",
                    !n.isRead ? "border-l-primary" : "border-l-transparent",
                  )}
                  onClick={() => void handleOpenItem(n)}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                      <p className="text-sm font-semibold text-foreground line-clamp-1">
                        {n.title}
                      </p>
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-[11px] font-medium leading-none shrink-0",
                          badge.badgeClass,
                        )}
                      >
                        {badge.label}
                      </span>
                      {importance === "HIGH" && (
                        <span className="rounded-full bg-pill-urgent px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-pill-urgent-foreground shrink-0">
                          High
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] text-muted-foreground whitespace-nowrap shrink-0 mt-0.5">
                      {new Date(n.createdAt).toLocaleDateString("en-GB", {
                        day: "numeric",
                        month: "short",
                      })}
                    </span>
                  </div>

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
                        void onMarkRead(n._id);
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
          render={<Link to={NOTIFICATIONS_ROUTE} onClick={onClose} />}
        >
          View all notifications
          <ExternalLink className="size-3.5 ml-1.5" />
        </Button>
      </div>
    </div>
  );
}
