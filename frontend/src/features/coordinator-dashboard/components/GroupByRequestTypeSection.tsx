import { Link } from "react-router";
import { SectionCard } from "@/components/SectionCard";
import { cn } from "@/lib/utils";

import { REQUEST_TYPE_LABELS } from "../labels";
import type { PendingRequestType, RequestTypeBreakdownItem } from "../types";
import { formatShortDate } from "@/lib/dateTime";
import { FROM_DASHBOARD } from "@/lib/dashboardOrigin";

interface GroupByRequestTypeSectionProps {
  requests?: RequestTypeBreakdownItem[];
  activeRequestType?: PendingRequestType[] | PendingRequestType;
  onSelectRequestType: (type: PendingRequestType) => void;
}

const REQUEST_DESTINATIONS: Partial<Record<PendingRequestType, string>> = {
  MANDATORY_REMOVAL: "/coordinator/removal-requests",
  EXTRA_HOURS: "/extra-hours",
};

export function GroupByRequestTypeSection({
  requests = [],
  activeRequestType,
  onSelectRequestType,
}: GroupByRequestTypeSectionProps) {
  const safeRequests = requests ?? [];
  const totalPending = safeRequests.reduce((sum, r) => sum + r.count, 0);

  const isTypeSelected = (type: PendingRequestType) =>
    Array.isArray(activeRequestType)
      ? activeRequestType.includes(type)
      : activeRequestType === type;

  return (
    <SectionCard
      title="Requests Awaiting Action"
      aside={
        <span
          className={cn(
            "rounded-full px-3 py-1 font-heading text-sm font-semibold",
            totalPending > 0
              ? "bg-pill-urgent text-pill-urgent-foreground"
              : "bg-passed text-passed-foreground",
          )}
        >
          {totalPending} action{totalPending === 1 ? "" : "s"} required
        </span>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {safeRequests.map((item) => {
          const isSelected = isTypeSelected(item.type);
          const workspaceUrl = REQUEST_DESTINATIONS[item.type];

          return (
            <div
              key={item.type}
              className={cn(
                "flex flex-col justify-between rounded-xl border p-4 transition",
                item.count > 0
                  ? "border-border bg-card"
                  : "border-border/60 bg-card/40 opacity-75",
                isSelected && "border-primary ring-2 ring-primary/40",
              )}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span className="font-heading text-base font-semibold">
                    {REQUEST_TYPE_LABELS[item.type] || item.type}
                  </span>
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-xs font-bold",
                      item.count > 0
                        ? "bg-pill-urgent text-pill-urgent-foreground"
                        : "bg-pill text-muted-foreground",
                    )}
                  >
                    {item.count}
                  </span>
                </div>

                <div className="mt-2 flex flex-col gap-1 text-xs text-muted-foreground">
                  <div>
                    <span>Party: </span>
                    <span className="font-semibold text-foreground">
                      {item.blockingParty}
                    </span>
                  </div>
                  {item.oldestCreatedAt && (
                    <div>
                      <span>Oldest: </span>
                      <span className="font-medium">
                        {formatShortDate(item.oldestCreatedAt)}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border/60 pt-3 text-xs">
                <button
                  type="button"
                  onClick={() => onSelectRequestType(item.type)}
                  className="font-semibold text-primary underline-offset-4 hover:underline"
                >
                  {isSelected ? "Clear filter" : "Filter students"}
                </button>
                {workspaceUrl && item.count > 0 && (
                  <>
                    <span className="text-muted-foreground">·</span>
                    <Link
                      to={workspaceUrl}
                      state={FROM_DASHBOARD}
                      className="font-semibold text-primary underline-offset-4 hover:underline"
                    >
                      Workspace
                    </Link>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </SectionCard>
  );
}
