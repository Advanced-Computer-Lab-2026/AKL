import { ArrowRight } from "lucide-react";
import { useNavigate } from "react-router";

import { Button } from "@/components/ui/button";
import type { Role } from "@/lib/auth-types";
import { cn } from "@/lib/utils";

import { getNotificationTypeBadge } from "../labels";
import type { Notification } from "../types";
import { getNotificationTargetHref } from "../utils";

interface NotificationRowProps {
  notification: Notification;
  role?: Role;
  busy: boolean;
  onMarkRead: (id: string) => Promise<void> | void;
}

export function NotificationRow({
  notification: n,
  role,
  busy,
  onMarkRead,
}: NotificationRowProps) {
  const navigate = useNavigate();
  const badge = getNotificationTypeBadge(n.type);
  const targetHref = getNotificationTargetHref(n, role);

  const handleOpenTarget = () => {
    if (!targetHref) return;
    if (!n.isRead && !busy) {
      void onMarkRead(n._id);
    }
    navigate(targetHref);
  };

  return (
    <li className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          {!n.isRead && (
            <span
              aria-label="Unread"
              className="size-2 shrink-0 rounded-full bg-primary"
            />
          )}
          <span
            className={cn(
              "rounded-full px-2.5 py-0.5 text-xs font-medium",
              badge.badgeClass,
            )}
          >
            {badge.label}
          </span>
          {!n.isRead && (
            <span className="rounded-full bg-pill-urgent px-2 py-0.5 text-xs font-medium text-pill-urgent-foreground">
              New
            </span>
          )}
        </div>
        <p className="mt-1.5 font-semibold">{n.title}</p>
        <p className="mt-1 text-sm text-muted-foreground">{n.message}</p>
        <p className="mt-1 text-xs text-muted-foreground">
          {new Date(n.createdAt).toLocaleString()}
        </p>
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-2 self-start">
        {targetHref && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              handleOpenTarget();
            }}
          >
            View
            <ArrowRight className="size-3.5" />
          </Button>
        )}
        {!n.isRead && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              void onMarkRead(n._id);
            }}
          >
            Mark as read
          </Button>
        )}
      </div>
    </li>
  );
}
