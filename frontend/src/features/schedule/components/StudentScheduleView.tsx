import type * as React from "react";

import { SectionCard } from "@/components/SectionCard";

import type { ScheduleView } from "../types";
import { bachelorProjectLabel, DAY_LABEL, scheduleGroupLabel } from "../utils";
import { WeekGrid } from "./WeekGrid";

interface StudentScheduleViewProps {
  schedule: ScheduleView;
  /** Buttons shown inside the card, opposite the status. */
  actions?: React.ReactNode;
  /** Credit hours used and the limit, shown opposite the days off. */
  hours?: { total: number; limit: number | null };
  /** Shown last inside the card, e.g. the validation summary and the next step. */
  footer?: React.ReactNode;
}

function formatStatus(status: string) {
  const text = status.toLowerCase().replaceAll("_", " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** A student's weekly calendar as staff see it. */
export function StudentScheduleView({
  schedule,
  actions,
  hours,
  footer,
}: StudentScheduleViewProps) {
  return (
    <SectionCard>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm text-muted-foreground">
          {[
            scheduleGroupLabel(schedule),
            // Req 59: the status staff see is calculated, e.g. Pending approval.
            formatStatus(schedule.calculatedStatus ?? schedule.workflowStatus),
            bachelorProjectLabel(schedule),
          ]
            .filter(Boolean)
            .join(" · ")}
        </span>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
      <WeekGrid schedule={schedule} />
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
        <p>
          Days off:{" "}
          {schedule.daysOff.length > 0
            ? schedule.daysOff.map((day) => DAY_LABEL[day]).join(", ")
            : "none"}
        </p>
        {hours && (
          <p className="tabular-nums">
            {hours.total}
            {hours.limit !== null && ` / ${hours.limit}`} credit hours
          </p>
        )}
      </div>
      {footer}
    </SectionCard>
  );
}
