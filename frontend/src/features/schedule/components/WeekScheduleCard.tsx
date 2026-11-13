import { SectionCard } from "@/components/SectionCard";

import type { ScheduleView } from "../types";
import { DAY_LABEL } from "../utils";
import { TodayCard } from "./TodayCard";
import { WeekGrid } from "./WeekGrid";

interface WeekScheduleCardProps {
  schedule: ScheduleView;
}

/** "This week" calendar plus today's list, for the signed-in student. */
export function WeekScheduleCard({ schedule }: WeekScheduleCardProps) {
  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_300px] print:grid-cols-1 print:gap-0">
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
        <p className="mt-4 text-sm text-muted-foreground">
          Days off:{" "}
          {schedule.daysOff.length > 0
            ? schedule.daysOff.map((day) => DAY_LABEL[day]).join(", ")
            : "none"}
        </p>
      </SectionCard>
      {/* "Today" doesn't belong on paper. */}
      <div className="print:hidden">
        <TodayCard schedule={schedule} />
      </div>
    </div>
  );
}
