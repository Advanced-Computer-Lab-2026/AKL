import type * as React from "react";
import { AlertTriangle } from "lucide-react";
import { useNavigate } from "react-router";

import { Button } from "@/components/ui/button";
import type { Role } from "@/lib/auth-types";
import { formatDateTime } from "@/lib/dateTime";
import { cn } from "@/lib/utils";

import { getNotificationImportance } from "../labels";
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
  const importance = getNotificationImportance(n.type);
  const targetHref = getNotificationTargetHref(n, role);
  const isClickable = Boolean(targetHref);

  const handleOpenTarget = () => {
    if (!targetHref || busy) return;
    if (!n.isRead) {
      void onMarkRead(n._id);
    }
    navigate(targetHref);
  };

  const handleRowClick = (event: React.MouseEvent<HTMLLIElement>) => {
    if ((event.target as HTMLElement).closest("button")) return;
    handleOpenTarget();
  };

  const handleRowKeyDown = (event: React.KeyboardEvent<HTMLLIElement>) => {
    if (event.target !== event.currentTarget) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      handleOpenTarget();
    }
  };

  return (
    <li
      role={isClickable ? "link" : undefined}
      tabIndex={isClickable ? 0 : undefined}
      onClick={isClickable ? handleRowClick : undefined}
      onKeyDown={isClickable ? handleRowKeyDown : undefined}
      className={cn(
        "flex flex-col gap-3 border-l-4 py-4 pr-5 pl-4 transition-colors sm:flex-row sm:items-start sm:justify-between",
        "hover:bg-muted/40",
        isClickable &&
          "cursor-pointer outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset",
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
          {formatDateTime(n.createdAt)}
        </p>
      </div>
      {!n.isRead && (
        <div className="flex shrink-0 flex-wrap items-center gap-2 self-start">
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
        </div>
      )}
    </li>
  );
}
