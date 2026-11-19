import { SectionCard } from "@/components/SectionCard";
import { cn } from "@/lib/utils";

import type { AdvisorBreakdownItem } from "../types";

interface GroupByAdvisorSectionProps {
  advisors?: AdvisorBreakdownItem[];
  activeAdvisorId?: string[] | string;
  onSelectAdvisor: (advisorId: string) => void;
}

export function GroupByAdvisorSection({
  advisors = [],
  activeAdvisorId,
  onSelectAdvisor,
}: GroupByAdvisorSectionProps) {
  const safeAdvisors = advisors ?? [];
  const unassigned = safeAdvisors.find((a) => a.advisorId === "UNASSIGNED");
  const assignedList = safeAdvisors.filter((a) => a.advisorId !== "UNASSIGNED");

  const isAdvisorActive = (id: string) =>
    Array.isArray(activeAdvisorId)
      ? activeAdvisorId.includes(id)
      : activeAdvisorId === id;

  return (
    <SectionCard
      title="Advising Workload & Progress by Advisor"
      aside={
        <span className="text-xs text-muted-foreground">
          {assignedList.length} active advisor{assignedList.length === 1 ? "" : "s"}
        </span>
      }
    >
      <div className="flex flex-col gap-4">
        {/* Urgent Unassigned Advising Students Alert if present */}
        {unassigned && unassigned.totalAssignedStudents > 0 && (
          <div
            className={cn(
              "flex flex-wrap items-center justify-between gap-3 rounded-xl border border-pill-urgent/80 bg-pill-urgent/15 p-4 text-pill-urgent-foreground",
              isAdvisorActive("UNASSIGNED") && "ring-2 ring-foreground",
            )}
          >
            <div>
              <span className="font-heading font-semibold">
                Unassigned Advising Students: {unassigned.totalAssignedStudents}
              </span>
              <p className="text-xs text-muted-foreground">
                These advising students have no active assigned advisor and need
                advisor assignment.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onSelectAdvisor("UNASSIGNED")}
              className="rounded-lg bg-pill-urgent px-3 py-1.5 text-xs font-semibold text-white transition hover:opacity-90"
            >
              {isAdvisorActive("UNASSIGNED")
                ? "Showing Unassigned"
                : "View Unassigned Students"}
            </button>
          </div>
        )}

        {/* Advisors Grid */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {assignedList.map((adv) => {
            const isSelected = isAdvisorActive(adv.advisorId);

            return (
              <div
                key={adv.advisorId}
                className={cn(
                  "flex flex-col justify-between rounded-xl border p-4 transition",
                  isSelected
                    ? "border-primary bg-primary/5 ring-2 ring-primary/40"
                    : "border-border bg-card hover:border-primary/40",
                )}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-heading text-base font-semibold leading-tight">
                      {adv.fullName}
                    </span>
                    {adv.isRemoved && (
                      <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                        Removed
                      </span>
                    )}
                  </div>
                  {adv.email && (
                    <span className="text-xs text-muted-foreground truncate block">
                      {adv.email}
                    </span>
                  )}

                  <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                    <div className="rounded-lg bg-muted/40 p-2">
                      <span className="text-muted-foreground block">Assigned:</span>
                      <span className="font-heading text-base font-bold">
                        {adv.totalAssignedStudents}
                      </span>
                    </div>
                    <div className="rounded-lg bg-muted/40 p-2">
                      <span className="text-muted-foreground block">Open:</span>
                      <span className="font-heading text-base font-bold text-pill-urgent-foreground">
                        {adv.openSchedulesCount}
                      </span>
                    </div>
                    <div className="rounded-lg bg-muted/40 p-2">
                      <span className="text-muted-foreground block">Processed:</span>
                      <span className="font-heading text-base font-bold text-passed-foreground">
                        {adv.processedSchedulesCount}
                      </span>
                    </div>
                    <div className="rounded-lg bg-muted/40 p-2">
                      <span className="text-muted-foreground block">Pending:</span>
                      <span className="font-heading text-base font-bold">
                        {adv.pendingRequestsCount}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-border/60 pt-3 text-xs">
                  <span className="text-muted-foreground">
                    Blocked by:{" "}
                    <strong className="text-foreground">
                      {adv.blockedByAdvisorCount}
                    </strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => onSelectAdvisor(adv.advisorId)}
                    className="font-semibold text-primary underline-offset-4 hover:underline"
                  >
                    {isSelected ? "Clear filter" : "Filter worklist"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </SectionCard>
  );
}
