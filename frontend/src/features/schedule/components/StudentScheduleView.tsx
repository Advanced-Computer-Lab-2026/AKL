import type * as React from "react";

import { SectionCard } from "@/components/SectionCard";

import type { ScheduleView } from "../types";
import { bachelorProjectLabel, DAY_LABEL, scheduleGroupLabel } from "../utils";
import { WeekAgenda } from "./WeekAgenda";
import { WeekGrid } from "./WeekGrid";

interface StudentScheduleViewProps {
  schedule: ScheduleView;
  /** Buttons in the card's top corner, e.g. Edit draft or Reassign (staff only). */
  actions?: React.ReactNode;
  /** Credit hours used and the limit, shown opposite the days off when known. */
  hours?: { total: number; limit: number | null };
  /** Shown last inside the card, e.g. the validation summary and the next step. */
  footer?: React.ReactNode;
  /** Lets each class open a View location button (the student's own page only). */
  locateRooms?: boolean;
}

function formatStatus(status: string) {
  const text = status.toLowerCase().replaceAll("_", " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * The one schedule card everyone sees: the student on their own page, and
 * advisors and coordinators on a student's Schedule tab, for normal and
 * advising students alike. Only the buttons and the footer differ by role.
 */
export function StudentScheduleView({
  schedule,
  actions,
  hours,
  footer,
  locateRooms,
}: StudentScheduleViewProps) {
  const summary = [
    scheduleGroupLabel(schedule),
    // Req 59: staff see the calculated status (e.g. Pending approval); students get the stored one.
    formatStatus(schedule.calculatedStatus ?? schedule.workflowStatus),
    bachelorProjectLabel(schedule),
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <SectionCard
      title="This week"
      aside={
        actions ? (
          <div className="flex flex-wrap gap-2 print:hidden">{actions}</div>
        ) : undefined
      }
    >
      {/* Pulled up under the title, outside the heading so it isn't read as part of it. */}
      <p className="-mt-2 mb-4 text-sm text-muted-foreground">{summary}</p>
      {/* Phones get a list of days; the grid would need scrolling sideways there. */}
      <div className="md:hidden print:hidden">
        <WeekAgenda schedule={schedule} locateRooms={locateRooms} />
      </div>
      <div className="hidden min-h-0 flex-1 flex-col md:flex print:flex">
        <WeekGrid schedule={schedule} locateRooms={locateRooms} />
      </div>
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
