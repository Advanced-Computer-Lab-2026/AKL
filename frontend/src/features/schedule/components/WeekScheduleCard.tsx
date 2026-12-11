import type { ScheduleView } from "../types";
import { StudentScheduleView } from "./StudentScheduleView";
import { TodayCard } from "./TodayCard";

interface WeekScheduleCardProps {
  schedule: ScheduleView;
}

/** The shared schedule card plus today's list, for the signed-in student. */
export function WeekScheduleCard({ schedule }: WeekScheduleCardProps) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[minmax(0,1fr)_300px] print:grid-cols-1 print:gap-0">
      <StudentScheduleView schedule={schedule} locateRooms />
      {/* "Today" doesn't belong on paper. */}
      <div className="print:hidden">
        <TodayCard schedule={schedule} />
      </div>
    </div>
  );
}
