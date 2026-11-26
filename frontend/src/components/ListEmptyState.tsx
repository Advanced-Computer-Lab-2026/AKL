import { Inbox, type LucideIcon } from "lucide-react";
import type * as React from "react";

import { cn } from "@/lib/utils";

interface ListEmptyStateProps {
  /** What happened and, where useful, what to do. */
  message: React.ReactNode;
  /** A few bold words above the message, where it helps. */
  title?: string;
  /** What is missing, as a picture. */
  icon?: LucideIcon;
  /** Actions, e.g. a "Clear filters" button. */
  children?: React.ReactNode;
  /** The default margin suits a ListPanel; pass "m-0" inside a padded card. */
  className?: string;
}

/** The app's empty state: a dashed box with an icon above a caption. */
export function ListEmptyState({
  message,
  title,
  icon: Icon = Inbox,
  children,
  className,
}: ListEmptyStateProps) {
  return (
    <div
      className={cn(
        "mx-5 mb-5 flex flex-col items-center gap-3 rounded-xl border-2 border-dashed border-border px-5 py-8 text-center",
        className,
      )}
    >
      <Icon aria-hidden="true" className="size-8 text-muted-foreground" />
      <div className="flex max-w-md flex-col gap-1">
        {title && <p className="font-heading text-lg font-semibold">{title}</p>}
        <p className="text-sm text-pretty text-muted-foreground">{message}</p>
      </div>
      {children}
    </div>
  );
}
