import { SectionCard } from "@/components/SectionCard";

import type { ScheduleView } from "../types";
import { DAY_LABEL, scheduleGroupLabel } from "../utils";
import { WeekGrid } from "./WeekGrid";

interface StudentScheduleViewProps {
  schedule: ScheduleView;
}

function formatStatus(status: string) {
  const text = status.toLowerCase().replaceAll("_", " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** A student's weekly calendar as staff see it. */
export function StudentScheduleView({ schedule }: StudentScheduleViewProps) {
  return (
    <SectionCard
      title={schedule.student.fullName}
      aside={
        <span className="text-sm text-muted-foreground">
          {scheduleGroupLabel(schedule) && `${scheduleGroupLabel(schedule)} · `}
          {formatStatus(schedule.workflowStatus)}
        </span>
      }
    >
      <WeekGrid schedule={schedule} />
      <p className="mt-4 text-sm text-muted-foreground">
        Days off:{" "}
        {schedule.daysOff.length > 0
          ? schedule.daysOff.map((day) => DAY_LABEL[day]).join(", ")
          : "none"}
      </p>
    </SectionCard>
  );
}
