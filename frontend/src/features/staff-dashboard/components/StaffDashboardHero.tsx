import { ArrowRight } from "lucide-react";
import { Link } from "react-router";

import { useAuth } from "@/hooks/useAuth";
import { ROLE_LABEL } from "@/lib/auth-types";
import { cn } from "@/lib/utils";
import { FROM_DASHBOARD } from "@/lib/dashboardOrigin";

interface StaffDashboardHeaderProps {
  /** Optional term or context suffix, e.g. "2026-2027 · Winter". */
  contextNote?: string;
  compact?: boolean;
}

function greeting(hour = new Date().getHours()) {
  if (hour < 12) return "Good morning";
  return hour < 18 ? "Good afternoon" : "Good evening";
}

function formattedToday() {
  return new Date().toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}

/** Greeting header for Advisor, Coordinator, and Administrator dashboards. */
export function StaffDashboardHeader({
  contextNote,
  compact = false,
}: StaffDashboardHeaderProps) {
  const { user } = useAuth();
  if (!user) return null;

  const firstName = user.fullName.split(" ")[0] ?? user.fullName;
  const roleLabel = ROLE_LABEL[user.role];
  const subtitle = contextNote
    ? `${formattedToday()} · ${roleLabel} · ${contextNote}`
    : `${formattedToday()} · ${roleLabel}`;

  return (
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0 flex-1">
        <h1
          data-page-title
          className={cn(
            "font-heading font-semibold text-foreground",
            compact ? "text-2xl sm:text-[28px]" : "text-3xl",
          )}
        >
          {greeting()}, {firstName}
        </h1>
        <p
          className={cn(
            "text-muted-foreground tabular-nums",
            compact ? "text-sm" : "mt-0.5 text-base",
          )}
        >
          {subtitle}
        </p>
      </div>
    </header>
  );
}

export interface CompactHeroShortcut {
  label: string;
  count: number;
  to: string;
}

interface CompactStaffHeroProps {
  eyebrow: string;
  headline: string;
  summary: string;
  pendingCount: number;
  isLoading?: boolean;
  shortcuts: readonly CompactHeroShortcut[];
}

/**
 * Compact 2-column hero overview designed to sit beside StaffNotificationsCard
 * so the entire staff dashboard fits cleanly on one screen without scrolling.
 */
export function CompactStaffHero({
  eyebrow,
  headline,
  summary,
  pendingCount,
  isLoading = false,
  shortcuts,
}: CompactStaffHeroProps) {
  const pillText = isLoading
    ? "Updating…"
    : pendingCount > 0
      ? `${pendingCount} pending`
      : "All caught up";

  return (
    <section
      aria-label={eyebrow}
      className="flex flex-col justify-between gap-3 rounded-2xl bg-primary px-6 py-5 text-primary-foreground lg:col-span-2"
    >
      <div className="flex flex-wrap items-center gap-2.5">
        <span className="text-xs font-semibold tracking-widest uppercase opacity-85">
          {eyebrow}
        </span>
        <span className="rounded-full bg-primary-foreground px-2.5 py-0.5 text-xs font-semibold text-primary tabular-nums">
          {pillText}
        </span>
      </div>

      <div>
        <h2 className="font-heading text-xl leading-tight font-semibold sm:text-2xl">
          {headline}
        </h2>
        <p className="mt-1 text-sm opacity-90 tabular-nums">{summary}</p>
      </div>

      <div
        className={cn(
          "grid grid-cols-1 gap-2.5",
          shortcuts.length === 2 ? "sm:grid-cols-2" : "sm:grid-cols-3",
        )}
      >
        {shortcuts.map((item) => (
          <Link
            key={item.label}
            to={item.to}
            state={FROM_DASHBOARD}
            className="group flex items-center justify-between gap-2 rounded-xl border border-primary-foreground/20 bg-primary-foreground/10 px-3.5 py-2.5 transition-colors outline-none hover:bg-primary-foreground/15 focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <div className="min-w-0">
              <span className="block font-heading text-xl leading-none font-semibold tabular-nums">
                {isLoading ? "—" : item.count}
              </span>
              <span className="mt-1 block truncate text-xs font-medium opacity-85">
                {item.label}
              </span>
            </div>
            <ArrowRight
              className="size-4 shrink-0 opacity-75 transition-transform group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </Link>
        ))}
      </div>
    </section>
  );
}
