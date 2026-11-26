import * as React from "react";
import { ArrowRight, CheckCircle2, type LucideIcon } from "lucide-react";
import { Link } from "react-router";

import { ListEmptyState } from "@/components/ListEmptyState";
import { IconLoader } from "@/components/IconLoader";
import { cn } from "@/lib/utils";

export interface WorkActionItem {
  id: string;
  title: string;
  subtitle?: string;
  badge?: string;
  badgeTone?: "default" | "urgent" | "passed";
  href?: string;
}

export interface WorkActionCardProps {
  title: string;
  subtitle?: string;
  icon: LucideIcon;
  items: readonly WorkActionItem[];
  totalCount?: number;
  emptyMessage?: string;
  href: string;
  isLoading?: boolean;
  className?: string;
}

const BADGE_TONE_CLASSES: Record<
  NonNullable<WorkActionItem["badgeTone"]>,
  string
> = {
  default: "bg-pill text-foreground",
  urgent: "bg-pill-urgent text-pill-urgent-foreground",
  passed: "bg-passed text-passed-foreground",
};

/**
 * Compact "work to be done" call-to-action card occupying ~1/6 to ~1/4 of the
 * dashboard screen. Lists up to 4 actionable items (or an empty state if none)
 * and provides a "View details" link to open the target workspace.
 */
export function WorkActionCard({
  title,
  icon: Icon,
  items,
  totalCount,
  emptyMessage = "Nothing pending right now.",
  href,
  isLoading = false,
  className,
}: WorkActionCardProps) {
  const count = totalCount ?? items.length;
  const previewItems = items.slice(0, 4);

  return (
    <section
      aria-label={`${title}: ${count} pending`}
      className={cn(
        "relative flex h-[19.6rem] flex-col justify-between overflow-hidden rounded-2xl border border-border bg-card p-5 text-card-foreground",
        className,
      )}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <div
            className={cn(
              "flex size-9 shrink-0 items-center justify-center rounded-xl",
              count > 0
                ? "bg-primary/10 text-primary"
                : "bg-pill text-muted-foreground",
            )}
          >
            {count > 0 ? (
              <Icon className="size-4.5" aria-hidden="true" />
            ) : (
              <CheckCircle2
                className="size-4.5 text-primary"
                aria-hidden="true"
              />
            )}
          </div>
          <h2 className="min-w-0 truncate font-heading text-base font-semibold text-foreground">
            {title}
          </h2>
        </div>

        <span
          className={cn(
            "inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 font-heading text-xs font-semibold tabular-nums",
            count > 0
              ? "bg-pill-urgent text-pill-urgent-foreground"
              : "bg-pill text-muted-foreground",
          )}
        >
          {isLoading ? "…" : `${count} pending`}
        </span>
      </div>

      {/* Body: Work list or empty state */}
      <div className="my-2 flex min-h-0 flex-1 flex-col justify-center overflow-hidden">
        {isLoading ? (
          <div className="flex items-center justify-center py-4">
            <IconLoader label={`Loading ${title.toLowerCase()}`} size="sm" />
          </div>
        ) : previewItems.length === 0 ? (
          <ListEmptyState
            icon={CheckCircle2}
            message={emptyMessage}
            className="m-0 py-4"
          />
        ) : (
          <ul className="divide-y divide-border/60 overflow-hidden rounded-xl border border-border/60 bg-background/40">
            {previewItems.map((item) => (
              <li key={item.id}>
                <Link
                  to={item.href ?? href}
                  className="flex w-full cursor-pointer items-center justify-between gap-2 px-3 py-2 text-xs transition-colors outline-none hover:bg-muted/50 focus-visible:bg-muted/50"
                >
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span className="truncate font-semibold text-foreground">
                      {item.title}
                    </span>
                    {item.subtitle && (
                      <span className="truncate text-[11px] text-muted-foreground tabular-nums">
                        · {item.subtitle}
                      </span>
                    )}
                  </div>
                  {item.badge && (
                    <span
                      className={cn(
                        "shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-semibold tabular-nums",
                        BADGE_TONE_CLASSES[item.badgeTone ?? "default"],
                      )}
                    >
                      {item.badge}
                    </span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Footer */}
      <div className="flex items-center justify-end pt-1">
        <Link
          to={href}
          className="inline-flex items-center gap-1 text-sm font-bold text-primary underline-offset-4 hover:underline focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-ring"
        >
          View details
          <span className="sr-only"> for {title}</span>
          <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}

/**
 * Single-screen dashboard grid holding up to 6 WorkActionCards (3x2 on desktop,
 * 2x2/2x3 on tablet) so each card occupies ~1/6 to ~1/4 of the screen without
 * overflowing the default viewport height.
 */
export function WorkActionGrid({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3",
        className,
      )}
    >
      {children}
    </div>
  );
}
