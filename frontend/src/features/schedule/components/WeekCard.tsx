import { Link } from "react-router";

import { SectionCard } from "@/components/SectionCard";
import { cn } from "@/lib/utils";

import { DAYS, type ScheduleView } from "../types";
import {
  courseSlot,
  DAY_LABEL,
  SLOT_BAR_CLASS,
  todayKey,
  visibleScheduleDays,
} from "../utils";

/** How many empty bars each day gets when there is no schedule. */
const BLANK_BARS = [1, 2, 3];
const BAR = "h-3.5 rounded-sm";

interface WeekCardProps {
  /** null draws a blank week */
  schedule: ScheduleView | null;
  /** Shown under the bars. */
  summary: string;
}

/** "This week": one column per day, one bar per class. */
export function WeekCard({ schedule, summary }: WeekCardProps) {
  const today = todayKey();
  const days = schedule ? visibleScheduleDays(schedule) : DAYS;

  return (
    <SectionCard
      title="This week"
      aside={
        <Link
          to="/student/schedule"
          className="text-sm font-semibold underline-offset-4 hover:underline"
        >
          Full schedule
        </Link>
      }
    >
      <ul className="flex flex-1 gap-2" aria-label="Classes per day this week">
        {days.map((day) => (
          <li key={day} className="flex min-w-0 flex-1 flex-col gap-1.5">
            <span
              className={cn(
                "rounded-control py-0.5 text-center text-xs font-semibold",
                day === today && "bg-primary text-primary-foreground",
              )}
            >
              {DAY_LABEL[day]}
            </span>
            <span className="sr-only">
              {schedule?.week[day]?.length ?? 0} classes
            </span>
            {schedule
              ? (schedule.week[day] ?? []).map((session) => (
                  <span
                    key={`${session.courseCode}-${session.type}-${session.startTime}`}
                    aria-hidden="true"
                    className={cn(
                      BAR,
                      SLOT_BAR_CLASS[courseSlot(schedule, session.courseCode)],
                    )}
                  />
                ))
              : BLANK_BARS.map((bar) => (
                  <span
                    key={bar}
                    aria-hidden="true"
                    className={cn(
                      BAR,
                      "border border-dashed border-foreground/25",
                    )}
                  />
                ))}
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-muted-foreground tabular-nums">
        {summary}
      </p>
    </SectionCard>
  );
}
