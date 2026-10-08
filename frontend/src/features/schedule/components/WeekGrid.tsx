import { cn } from "@/lib/utils";

import { DAYS, type ScheduleView } from "../types";
import {
  courseSlot,
  DAY_LABEL,
  hourRange,
  SLOT_CLASS,
  todayKey,
  toHours,
} from "../utils";

const MIN_HOUR_REM = 3;

interface WeekGridProps {
  schedule: Pick<ScheduleView, "week" | "courses">;
}

export function WeekGrid({ schedule }: WeekGridProps) {
  const { start, end } = hourRange(schedule);
  const hours = Array.from({ length: end - start }, (_, i) => start + i);
  const today = todayKey();

  const hourCount = hours.length;
  const percent = (value: number) => `${(value / hourCount) * 100}%`;

  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-x-auto">
      <div className="flex min-h-0 min-w-[640px] flex-1 flex-col">
        <div className="flex shrink-0">
          <div className="w-12 shrink-0" />
          {DAYS.map((day) => (
            <div key={day} className="flex flex-1 justify-center">
              <span
                className={cn(
                  "rounded-lg px-3 py-1.5 text-sm font-semibold",
                  day === today && "bg-primary text-primary-foreground",
                )}
              >
                {DAY_LABEL[day]}
              </span>
            </div>
          ))}
        </div>

        <div
          style={{ minHeight: `${hourCount * MIN_HOUR_REM}rem` }}
          className="mt-2 flex flex-1"
        >
          <div className="flex w-12 shrink-0 flex-col">
            {hours.map((hour) => (
              <div key={hour} className="flex-1 text-xs text-muted-foreground">
                {hour}:00
              </div>
            ))}
          </div>
          {DAYS.map((day) => (
            <div
              key={day}
              style={{
                backgroundImage: `repeating-linear-gradient(to bottom, transparent 0, transparent calc(${percent(1)} - 1px), var(--border) calc(${percent(1)} - 1px), var(--border) ${percent(1)})`,
              }}
              className="relative flex-1 border-l border-border"
            >
              {schedule.week[day].map((session) => {
                const from = toHours(session.startTime);
                const length = toHours(session.endTime) - from;
                return (
                  <div
                    key={`${session.courseCode}-${session.type}`}
                    style={{
                      top: `calc(${percent(from - start)} + 2px)`,
                      height: `calc(${percent(length)} - 4px)`,
                    }}
                    className={cn(
                      "absolute inset-x-1 flex flex-col overflow-hidden rounded-[10px] px-2 py-1.5",
                      SLOT_CLASS[courseSlot(schedule, session.courseCode)],
                    )}
                  >
                    <span className="text-[13px] font-semibold">
                      {session.courseCode}
                    </span>
                    {length > 1 && (
                      <span className="truncate text-xs">
                        {session.courseName}
                      </span>
                    )}
                    <span className="text-xs">
                      {session.type[0] + session.type.slice(1).toLowerCase()} ·{" "}
                      {session.room}
                    </span>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
