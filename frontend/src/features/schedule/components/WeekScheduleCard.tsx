import { SectionCard } from "@/components/SectionCard";

import type { ScheduleView } from "../types";
import { TodayCard } from "./TodayCard";
import { WeekGrid } from "./WeekGrid";

interface WeekScheduleCardProps {
  schedule: ScheduleView;
}

/** "This week" calendar plus today's list, for the signed-in student. */
export function WeekScheduleCard({ schedule }: WeekScheduleCardProps) {
  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_300px] print:grid-cols-1">
      <SectionCard
        title="This week"
        aside={
          schedule.groupNumber !== null && (
            <span className="text-sm text-muted-foreground">
              Group {schedule.groupNumber}
            </span>
          )
        }
      >
        <WeekGrid schedule={schedule} />
      </SectionCard>
      {/* "Today" doesn't belong on paper. */}
      <div className="print:hidden">
        <TodayCard schedule={schedule} />
      </div>
    </div>
  );
}
