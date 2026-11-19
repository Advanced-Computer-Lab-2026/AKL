import { SectionCard } from "@/components/SectionCard";
import { cn } from "@/lib/utils";

import type {
  BlockingParty,
  StudentType,
  StudentTypeBreakdown,
} from "../types";

interface GroupByStudentTypeSectionProps {
  data: StudentTypeBreakdown;
  activeStudentType?: StudentType[] | StudentType;
  activeStatus?: string[] | string;
  activeBlockingBy?: BlockingParty[] | BlockingParty;
  onFilterChange: (filters: {
    studentType?: StudentType[];
    workflowStatus?: string[];
    blockingBy?: BlockingParty[];
  }) => void;
}

export function GroupByStudentTypeSection({
  data,
  activeStudentType,
  activeStatus,
  activeBlockingBy,
  onFilterChange,
}: GroupByStudentTypeSectionProps) {
  const { NORMAL, ADVISING } = data ?? {};

  const isTypeActive = (type: StudentType) =>
    Array.isArray(activeStudentType)
      ? activeStudentType.includes(type)
      : activeStudentType === type;

  const isStatusActive = (status: string) =>
    Array.isArray(activeStatus)
      ? activeStatus.includes(status)
      : activeStatus === status;

  const isBlockingActive = (by: BlockingParty) =>
    Array.isArray(activeBlockingBy)
      ? activeBlockingBy.includes(by)
      : activeBlockingBy === by;

  const toggleStatus = (type: StudentType, status: string) => {
    const currentStatuses = Array.isArray(activeStatus)
      ? activeStatus
      : activeStatus
        ? [activeStatus]
        : [];
    const nextStatuses = currentStatuses.includes(status)
      ? currentStatuses.filter((s) => s !== status)
      : [...currentStatuses, status];

    const currentTypes = Array.isArray(activeStudentType)
      ? activeStudentType
      : activeStudentType
        ? [activeStudentType]
        : [];
    const nextTypes = currentTypes.includes(type)
      ? currentTypes
      : [...currentTypes, type];

    onFilterChange({
      studentType: nextTypes.length > 0 ? nextTypes : undefined,
      workflowStatus: nextStatuses.length > 0 ? nextStatuses : undefined,
    });
  };

  const toggleBlocking = (by: BlockingParty) => {
    const currentBlockings = Array.isArray(activeBlockingBy)
      ? activeBlockingBy
      : activeBlockingBy
        ? [activeBlockingBy]
        : [];
    const nextBlockings = currentBlockings.includes(by)
      ? currentBlockings.filter((b) => b !== by)
      : [...currentBlockings, by];

    const currentTypes = Array.isArray(activeStudentType)
      ? activeStudentType
      : activeStudentType
        ? [activeStudentType]
        : [];
    const nextTypes = currentTypes.includes("ADVISING")
      ? currentTypes
      : [...currentTypes, "ADVISING" as StudentType];

    onFilterChange({
      studentType: nextTypes.length > 0 ? nextTypes : undefined,
      blockingBy: nextBlockings.length > 0 ? nextBlockings : undefined,
    });
  };

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* Normal Students Card */}
      <SectionCard
        title="Normal Students"
        aside={
          <span className="rounded-full bg-pill px-3 py-1 font-heading text-sm font-semibold text-pill-foreground">
            {NORMAL?.total ?? 0} total
          </span>
        }
      >
        <div className="flex flex-col gap-4">
          <p className="text-sm text-muted-foreground">
            Standard schedule distribution and group-based swap requests.
          </p>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <button
              type="button"
              onClick={() => toggleStatus("NORMAL", "SWAP_REQUEST_OPEN")}
              className={cn(
                "flex flex-col items-start rounded-xl border p-3 text-left transition hover:border-primary/50 focus-visible:outline-2 focus-visible:outline-ring",
                isTypeActive("NORMAL") && isStatusActive("SWAP_REQUEST_OPEN")
                  ? "border-pill-urgent bg-pill-urgent/10"
                  : "border-border bg-card",
              )}
            >
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Open Swaps
              </span>
              <span className="font-heading text-2xl font-bold text-pill-urgent-foreground">
                {NORMAL?.openSwapsCount ?? 0}
              </span>
              <span className="text-xs text-muted-foreground">
                Awaiting match / action
              </span>
            </button>

            <button
              type="button"
              onClick={() => toggleStatus("NORMAL", "SWAP_COMPLETED")}
              className={cn(
                "flex flex-col items-start rounded-xl border p-3 text-left transition hover:border-primary/50 focus-visible:outline-2 focus-visible:outline-ring",
                isTypeActive("NORMAL") && isStatusActive("SWAP_COMPLETED")
                  ? "border-passed bg-passed/10"
                  : "border-border bg-card",
              )}
            >
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Completed Swaps
              </span>
              <span className="font-heading text-2xl font-bold text-passed-foreground">
                {NORMAL?.completedSwapsCount ?? 0}
              </span>
              <span className="text-xs text-muted-foreground">
                Finalized swaps
              </span>
            </button>

            <button
              type="button"
              onClick={() => toggleStatus("NORMAL", "SCHEDULE_ASSIGNED")}
              className={cn(
                "flex flex-col items-start rounded-xl border p-3 text-left transition hover:border-primary/50 focus-visible:outline-2 focus-visible:outline-ring",
                isTypeActive("NORMAL") && isStatusActive("SCHEDULE_ASSIGNED")
                  ? "border-primary bg-primary/10"
                  : "border-border bg-card",
              )}
            >
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Standard Assigned
              </span>
              <span className="font-heading text-2xl font-bold">
                {NORMAL?.statusBreakdown?.SCHEDULE_ASSIGNED ?? 0}
              </span>
              <span className="text-xs text-muted-foreground">
                Active schedule
              </span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 border-t border-border/60 pt-3 text-xs text-muted-foreground">
            <span>Other:</span>
            <button
              type="button"
              onClick={() => toggleStatus("NORMAL", "NO_SCHEDULE")}
              className={cn(
                "rounded-md px-2 py-0.5 hover:bg-muted",
                isStatusActive("NO_SCHEDULE") &&
                  "bg-muted font-bold text-foreground",
              )}
            >
              schedule ({NORMAL?.statusBreakdown?.NO_SCHEDULE ?? 0})
            </button>
            <button
              type="button"
              onClick={() => toggleStatus("NORMAL", "SWAP_WITHDRAWN")}
              className={cn(
                "rounded-md px-2 py-0.5 hover:bg-muted",
                isStatusActive("SWAP_WITHDRAWN") &&
                  "bg-muted font-bold text-foreground",
              )}
            >
              Withdrawn ({NORMAL?.statusBreakdown?.SWAP_WITHDRAWN ?? 0})
            </button>
            <button
              type="button"
              onClick={() => toggleStatus("NORMAL", "SWAP_EXPIRED")}
              className={cn(
                "rounded-md px-2 py-0.5 hover:bg-muted",
                isStatusActive("SWAP_EXPIRED") &&
                  "bg-muted font-bold text-foreground",
              )}
            >
              {NORMAL?.statusBreakdown?.SWAP_EXPIRED ?? 0})
            </button>
          </div>
        </div>
      </SectionCard>

      {/* Advising Students Lifecycle Pipeline Card */}
      <SectionCard
        title="Advising Students Lifecycle"
        aside={
          <span className="rounded-full bg-pill px-3 py-1 font-heading text-sm font-semibold text-pill-foreground">
            {ADVISING?.total ?? 0} total
          </span>
        }
      >
        <div className="flex flex-col gap-4">
          <p className="text-sm text-muted-foreground">
            Drafting, review, approvals, settlement, and processing pipeline.
          </p>

          {/* Pipeline Stage Buckets */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {[
              {
                stage: "draft",
                label: "1. Draft",
                count: ADVISING?.lifecyclePipeline?.draft ?? 0,
                hint: "Draft / Reopened",
              },
              {
                stage: "review",
                label: "2. Review",
                count: ADVISING?.lifecyclePipeline?.review ?? 0,
                hint: "Student Review",
              },
              {
                stage: "changeRequest",
                label: "3. Slot Change",
                count: ADVISING?.lifecyclePipeline?.changeRequest ?? 0,
                hint: "Change Requested",
              },
              {
                stage: "approval",
                label: "4. Approval",
                count: ADVISING?.lifecyclePipeline?.approval ?? 0,
                hint: "Pending Coordinator",
              },
              {
                stage: "settlement",
                label: "5. Settlement",
                count: ADVISING?.lifecyclePipeline?.settlement ?? 0,
                hint: "Payment / Deferred",
              },
              {
                stage: "processing",
                label: "6. Processed",
                count: ADVISING?.lifecyclePipeline?.processing ?? 0,
                hint: "Ready / Processed",
              },
            ].map(({ stage, label, count, hint }) => (
              <button
                key={stage}
                type="button"
                onClick={() =>
                  onFilterChange({
                    studentType: ["ADVISING"],
                  })
                }
                className="flex flex-col rounded-lg border border-border bg-card/60 p-2 text-left transition hover:border-primary/40 focus-visible:outline-2 focus-visible:outline-ring"
              >
                <span className="text-xs font-semibold text-muted-foreground">
                  {label}
                </span>
                <span className="font-heading text-lg font-bold">{count}</span>
                <span className="text-[11px] text-muted-foreground truncate">
                  {hint}
                </span>
              </button>
            ))}
          </div>

          {/* Blocking Step Breakdown */}
          <div className="border-t border-border/60 pt-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Blocked By:
            </span>
            <div className="mt-2 flex flex-wrap gap-2">
              {[
                {
                  by: "COORDINATOR" as BlockingParty,
                  label: "Coordinator",
                  count: ADVISING?.blockedBy?.COORDINATOR ?? 0,
                  className: "bg-pill-urgent text-pill-urgent-foreground",
                },
                {
                  by: "ADVISOR" as BlockingParty,
                  label: "Advisor",
                  count: ADVISING?.blockedBy?.ADVISOR ?? 0,
                  className: "bg-pill text-pill-foreground",
                },
                {
                  by: "STUDENT" as BlockingParty,
                  label: "Student",
                  count: ADVISING?.blockedBy?.STUDENT ?? 0,
                  className: "bg-pill text-pill-foreground",
                },
                {
                  by: "FINANCE" as BlockingParty,
                  label: "Finance",
                  count: ADVISING?.blockedBy?.FINANCE ?? 0,
                  className: "bg-pill text-pill-foreground",
                },
              ].map(({ by, label, count, className }) => (
                <button
                  key={by}
                  type="button"
                  onClick={() => toggleBlocking(by)}
                  className={cn(
                    "flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition hover:opacity-85 focus-visible:outline-2 focus-visible:outline-ring",
                    className,
                    isBlockingActive(by) && "ring-2 ring-foreground",
                  )}
                >
                  <span>{label}:</span>
                  <span className="font-bold">{count}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </SectionCard>
    </div>
  );
}
