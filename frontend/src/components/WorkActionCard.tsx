import * as React from "react";
import {
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  type LucideIcon,
} from "lucide-react";
import { Link } from "react-router";

import { IconLoader } from "@/components/IconLoader";
import { ListEmptyState } from "@/components/ListEmptyState";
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
  compact?: boolean;
  className?: string;
}

const BADGE_TONE_CLASSES: Record<
  NonNullable<WorkActionItem["badgeTone"]>,
  string
> = {
  default: "bg-pill text-pill-foreground",
  urgent: "bg-pill-urgent text-pill-urgent-foreground",
  passed: "bg-passed text-passed-foreground",
};

/**
 * Structured dashboard queue card showing a concise subtitle, live pending
 * count, up to 4 clickable items (or a calm caught-up empty state), and a
 * footer link to the full workspace.
 */
export function WorkActionCard({
  title,
  subtitle,
  icon: Icon,
  items,
  totalCount,
  emptyMessage = "Nothing pending right now.",
  href,
  isLoading = false,
  compact = false,
  className,
}: WorkActionCardProps) {
  const count = totalCount ?? items.length;
  const previewItems = items.slice(0, compact ? 3 : 4);
  const remaining = Math.max(0, count - previewItems.length);

  return (
    <section
      aria-label={`${title}: ${count} pending`}
      className={cn(
        "flex flex-col justify-between rounded-2xl border border-border bg-card text-card-foreground",
        compact
          ? "gap-3 p-5"
          : "min-h-[16.5rem] gap-4 p-5 sm:p-6",
        className,
      )}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-2.5">
          <div
            className={cn(
              "mt-0.5 flex shrink-0 items-center justify-center rounded-xl transition-colors",
              compact ? "size-8" : "size-9",
              count > 0 && !isLoading
                ? "bg-primary text-primary-foreground"
                : "bg-secondary text-secondary-foreground",
            )}
          >
            {count > 0 || isLoading ? (
              <Icon
                className={compact ? "size-4" : "size-4.5"}
                aria-hidden="true"
              />
            ) : (
              <CheckCircle2
                className={compact ? "size-4" : "size-4.5"}
                aria-hidden="true"
              />
            )}
          </div>
          <div className="min-w-0">
            <h2
              className={cn(
                "truncate font-heading leading-snug font-semibold text-foreground",
                compact ? "text-base" : "text-lg",
              )}
            >
              {title}
            </h2>
            {subtitle && (
              <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">
                {subtitle}
              </p>
            )}
          </div>
        </div>

        <span
          className={cn(
            "inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap tabular-nums",
            isLoading
              ? "bg-pill text-muted-foreground"
              : count > 0
                ? "bg-pill-urgent text-pill-urgent-foreground"
                : "bg-passed text-passed-foreground",
          )}
        >
          {isLoading ? "…" : count > 0 ? `${count} pending` : "Caught up"}
        </span>
      </div>

      {/* Body: Work list or empty state */}
      <div className="flex min-h-0 flex-1 flex-col justify-center">
        {isLoading ? (
          <div
            className={cn(
              "flex items-center justify-center",
              compact ? "py-4" : "py-6",
            )}
          >
            <IconLoader label={`Loading ${title.toLowerCase()}`} size="sm" />
          </div>
        ) : previewItems.length === 0 ? (
          <ListEmptyState
            size="compact"
            icon={CheckCircle2}
            message={emptyMessage}
            className={cn(
              "m-0 flex-1 rounded-xl bg-background/40",
              compact ? "py-6" : "py-8",
            )}
          />
        ) : (
          <ul className="divide-y divide-border/70 overflow-hidden rounded-xl border border-border/70 bg-background/40">
            {previewItems.map((item) => (
              <li key={item.id}>
                <Link
                  to={item.href ?? href}
                  className={cn(
                    "group flex w-full items-center justify-between gap-3 transition-colors outline-none hover:bg-accent/50 focus-visible:bg-accent/50",
                    compact ? "px-3 py-2" : "px-3.5 py-2.5",
                  )}
                >
                  <div className="flex min-w-0 flex-col">
                    <span className="truncate text-sm font-semibold text-foreground">
                      {item.title}
                    </span>
                    {item.subtitle && (
                      <span className="truncate text-xs text-muted-foreground tabular-nums">
                        {item.subtitle}
                      </span>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {item.badge && (
                      <span
                        className={cn(
                          "rounded-control px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap tabular-nums",
                          BADGE_TONE_CLASSES[item.badgeTone ?? "default"],
                        )}
                      >
                        {item.badge}
                      </span>
                    )}
                    <ChevronRight
                      className="size-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-muted-foreground tabular-nums">
          {!isLoading && remaining > 0 ? `+${remaining} more in queue` : ""}
        </span>
        <Link
          to={href}
          className="inline-flex items-center gap-1 text-sm font-semibold text-primary underline-offset-4 hover:underline focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-ring"
        >
          View all
          <span className="sr-only"> for {title}</span>
          <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}

/**
 * Responsive dashboard grid for WorkActionCards: 2 columns for 4-card layouts
 * (Advisor) and 3 columns on wide screens for 6-card layouts (Coordinator / Admin).
 */
export function WorkActionGrid({
  children,
  columns = 3,
  className,
}: {
  children: React.ReactNode;
  columns?: 2 | 3;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "grid grid-cols-1 gap-5 md:grid-cols-2",
        columns === 3 && "xl:grid-cols-3",
        className,
      )}
    >
      {children}
    </div>
  );
}
