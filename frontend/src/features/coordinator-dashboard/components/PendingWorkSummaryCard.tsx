import * as React from "react";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
} from "lucide-react";

import { cn } from "@/lib/utils";
import type {
  PendingWorkDashboardSummary,
  PendingWorkFilters,
  PendingWorkStudentRow,
} from "../types";

export interface PendingWorkSummaryCardProps {
  summary: PendingWorkDashboardSummary;
  items: PendingWorkStudentRow[];
  totalCount: number;
  filters: PendingWorkFilters;
  searchQuery?: string;
  onNavigate: () => void;
  className?: string;
}

export function PendingWorkSummaryCard({
  summary,
  items = [],
  totalCount = 0,
  filters,
  searchQuery,
  onNavigate,
  className,
}: PendingWorkSummaryCardProps) {
  // Compute pending metrics from summary
  const advisingPipeline = summary?.byStudentType?.ADVISING?.lifecyclePipeline;
  const openAdvisingCount =
    (advisingPipeline?.draft || 0) +
    (advisingPipeline?.review || 0) +
    (advisingPipeline?.changeRequest || 0) +
    (advisingPipeline?.approval || 0) +
    (advisingPipeline?.settlement || 0);

  const pendingRequestsCount =
    summary?.byRequestType?.reduce((sum, r) => sum + r.count, 0) ?? 0;

  const blockedByCoordinatorCount =
    summary?.byStudentType?.ADVISING?.blockedBy?.COORDINATOR || 0;
  const blockedByAdvisorCount =
    summary?.byStudentType?.ADVISING?.blockedBy?.ADVISOR || 0;

  // Filter items that are pending
  const isPending = (s: PendingWorkStudentRow) =>
    s.hasPendingRequests ||
    (s.studentType === "ADVISING" && s.workflowStatus !== "PROCESSED") ||
    (s.studentType === "NORMAL" && s.workflowStatus === "SWAP_REQUEST_OPEN") ||
    s.blockingStep?.by === "COORDINATOR" ||
    s.blockingStep?.by === "ADVISOR";

  const pendingItems = filters.onlyPendingWork
    ? items
    : items.filter(isPending);

  const pendingCount = filters.onlyPendingWork
    ? totalCount
    : pendingItems.length > 0
      ? totalCount
      : 0;

  const isFiltered = Boolean(
    (filters.studentType && filters.studentType.length > 0) ||
    (filters.workflowStatus && filters.workflowStatus.length > 0) ||
    (filters.blockingBy && filters.blockingBy.length > 0) ||
    (filters.requestType && filters.requestType.length > 0) ||
    (filters.advisorId && filters.advisorId.length > 0) ||
    searchQuery?.trim(),
  );

  // Take a preview slice of up to 3 pending students
  const previewStudents = pendingItems.slice(0, 3);
  const remainingCount = Math.max(0, totalCount - previewStudents.length);

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onNavigate}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onNavigate();
        }
      }}
      className={cn(
        "group relative flex w-full max-w-2xl flex-col gap-5 rounded-2xl border border-border bg-card p-6 shadow-sm transition hover:border-primary/60 hover:shadow-md cursor-pointer focus-visible:outline-2 focus-visible:outline-ring",
        className,
      )}
    >
      {/* Header Row */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div
            className={cn(
              "flex size-11 shrink-0 items-center justify-center rounded-xl",
              pendingCount > 0
                ? "bg-primary/10 text-primary"
                : "bg-pill text-muted-foreground",
            )}
          >
            {pendingCount > 0 ? (
              <Clock className="size-5.5" />
            ) : (
              <CheckCircle2 className="size-5.5 text-primary" />
            )}
          </div>
          <div>
            <h3 className="font-heading text-lg font-semibold text-foreground transition-colors group-hover:text-primary">
              Student Pending Work
            </h3>
            <p className="text-xs text-muted-foreground">
              {pendingCount > 0
                ? `${pendingCount} student${pendingCount === 1 ? "" : "s"} requiring attention or action${isFiltered ? " (filtered)" : ""}`
                : isFiltered
                  ? "No pending students match the selected filters"
                  : "All student schedules are processed and up to date"}
            </p>
          </div>
        </div>

        <span
          className={cn(
            "inline-flex shrink-0 items-center rounded-full px-3 py-1 font-heading text-xs font-semibold",
            pendingCount > 0
              ? "bg-pill-urgent text-pill-urgent-foreground"
              : "bg-pill text-muted-foreground",
          )}
        >
          {pendingCount} Pending
        </span>
      </div>

      {/* Content Area */}
      {pendingCount === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border/80 bg-muted/20 px-4 py-8 text-center">
          <CheckCircle2 className="mb-2 size-8 text-primary" />
          <p className="font-heading text-sm font-semibold text-foreground">
            No Pending Student Work
          </p>
          <p className="mt-1 max-w-sm text-xs text-muted-foreground">
            {isFiltered
              ? "No pending student work matches your current filters or search query."
              : "All student schedules are processed and there are no requests awaiting action."}
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {/* Quick Metrics Breakdown */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <div className="rounded-xl border border-border/60 bg-muted/30 p-2.5 text-center">
              <div className="text-[11px] text-muted-foreground">
                Open Advising
              </div>
              <div className="font-heading text-base font-bold text-foreground">
                {openAdvisingCount}
              </div>
            </div>
            <div className="rounded-xl border border-border/60 bg-muted/30 p-2.5 text-center">
              <div className="text-[11px] text-muted-foreground">
                Pending Requests
              </div>
              <div className="font-heading text-base font-bold text-foreground">
                {pendingRequestsCount}
              </div>
            </div>
            <div className="rounded-xl border border-border/60 bg-muted/30 p-2.5 text-center">
              <div className="text-[11px] text-muted-foreground">
                Blocked by Coord.
              </div>
              <div className="font-heading text-base font-bold text-foreground">
                {blockedByCoordinatorCount}
              </div>
            </div>
            <div className="rounded-xl border border-border/60 bg-muted/30 p-2.5 text-center">
              <div className="text-[11px] text-muted-foreground">
                Blocked by Advisor
              </div>
              <div className="font-heading text-base font-bold text-foreground">
                {blockedByAdvisorCount}
              </div>
            </div>
          </div>

          {/* Student Preview Rows */}
          {previewStudents.length > 0 && (
            <div className="flex flex-col gap-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Pending Students Preview
              </div>
              <div className="divide-y divide-border/60 overflow-hidden rounded-xl border border-border/60 bg-card">
                {previewStudents.map((st) => (
                  <div
                    key={st.studentId}
                    className="flex items-center justify-between gap-3 px-3 py-2 text-xs transition-colors hover:bg-muted/40"
                  >
                    <div className="flex min-w-0 flex-col">
                      <span className="truncate font-medium text-foreground">
                        {st.fullName}
                      </span>
                      <span className="font-mono text-[11px] text-muted-foreground">
                        {st.gucId} • {st.major}
                      </span>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <span className="rounded-md bg-pill px-2 py-0.5 text-[11px] font-medium text-foreground">
                        {st.studentType}
                      </span>
                      {st.blockingStep?.by &&
                        st.blockingStep.by !== "NONE" && (
                          <span className="rounded-md bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-400">
                            Blocked: {st.blockingStep.by}
                          </span>
                        )}
                      {(st.pendingRequests?.length ?? 0) > 0 && (
                        <span className="rounded-md bg-pill-urgent px-2 py-0.5 text-[11px] font-medium text-pill-urgent-foreground">
                          {st.pendingRequests?.length} req
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {remainingCount > 0 && (
                <p className="text-center text-xs text-muted-foreground">
                  +{remainingCount} more student
                  {remainingCount === 1 ? "" : "s"} awaiting action
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {/* Footer Link */}
      <div className="flex items-center justify-between border-t border-border/60 pt-3 text-xs">
        <span className="text-muted-foreground">
          {pendingCount > 0
            ? "Click to open the Students Directory with activated filters"
            : "Click to open the full Students Directory"}
        </span>
        <span className="flex items-center gap-1 font-semibold text-primary underline-offset-4 group-hover:underline">
          View details
          <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
        </span>
      </div>
    </div>
  );
}
