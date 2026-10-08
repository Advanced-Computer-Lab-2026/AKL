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

const HOUR_PX = 64;

interface WeekGridProps {
  schedule: ScheduleView;
}

export function WeekGrid({ schedule }: WeekGridProps) {
  const { start, end } = hourRange(schedule);
  const hours = Array.from({ length: end - start }, (_, i) => start + i);
  const today = todayKey();

  return (
    <div className="overflow-x-auto print:overflow-visible">
      <div className="min-w-[640px] print:min-w-0">
        <div className="flex">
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

        <div className="mt-2 flex">
          <div className="w-12 shrink-0">
            {hours.map((hour) => (
              <div
                key={hour}
                style={{ height: HOUR_PX }}
                className="text-xs text-muted-foreground"
              >
                {hour}:00
              </div>
            ))}
          </div>
          {DAYS.map((day) => (
            <div
              key={day}
              style={{
                height: hours.length * HOUR_PX,
                backgroundImage: `repeating-linear-gradient(to bottom, transparent 0, transparent ${HOUR_PX - 1}px, var(--border) ${HOUR_PX - 1}px, var(--border) ${HOUR_PX}px)`,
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
                      top: (from - start) * HOUR_PX + 2,
                      height: length * HOUR_PX - 4,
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
