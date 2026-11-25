import { AlertTriangle, ArrowRight } from "lucide-react";
import { useNavigate } from "react-router";

import { Button } from "@/components/ui/button";
import type { Role } from "@/lib/auth-types";
import { cn } from "@/lib/utils";

import { getNotificationImportance } from "../labels";
import type { Notification } from "../types";
import { getNotificationTargetHref } from "../utils";
import { formatDateTime } from "@/lib/dateTime";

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
  const importance = getNotificationImportance(n.type);
  const targetHref = getNotificationTargetHref(n, role);

  const handleOpenTarget = () => {
    if (!targetHref) return;
    if (!n.isRead && !busy) {
      void onMarkRead(n._id);
    }
    navigate(targetHref);
  };

  return (
    <li
      className={cn(
        "flex flex-col gap-3 py-4 pl-4 pr-5 sm:flex-row sm:items-start sm:justify-between border-l-4 transition-colors",
        !n.isRead ? "border-l-primary" : "border-l-transparent",
      )}
    >
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-semibold">{n.title}</p>
          {importance === "HIGH" && (
            <AlertTriangle
              className="size-4 shrink-0 text-destructive dark:text-red-400"
              aria-label="High importance"
            >
              <title>High importance</title>
            </AlertTriangle>
          )}
          {importance === "MEDIUM" && (
            <AlertTriangle
              className="size-4 shrink-0 text-amber-500 dark:text-amber-400"
              aria-label="Medium importance"
            >
              <title>Medium importance</title>
            </AlertTriangle>
          )}
        </div>
        <p className="mt-1 text-sm text-muted-foreground">{n.message}</p>
        <p className="mt-1 text-xs text-muted-foreground/65">
          {new Date(n.createdAt).toLocaleString()}
        </p>
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-2 self-start">
        {targetHref && (
          <button
            type="button"
            disabled={busy}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              handleOpenTarget();
            }}
            className="inline-flex items-center gap-1 font-semibold text-primary underline-offset-4 hover:underline text-sm focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50"
          >
            View details
            <ArrowRight className="size-3.5" />
          </button>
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
