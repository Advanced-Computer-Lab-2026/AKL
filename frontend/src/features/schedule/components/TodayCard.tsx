import { CalendarOff } from "lucide-react";
import { ListEmptyState } from "@/components/ListEmptyState";
import { RoomLink } from "@/components/RoomLink";
import { SectionCard } from "@/components/SectionCard";
import { cn } from "@/lib/utils";

import type { ScheduleView } from "../types";
import { courseSlot, SLOT_BAR_CLASS, todayKey } from "../utils";
import { formatClockRange } from "@/lib/dateTime";

interface TodayCardProps {
  schedule: ScheduleView;
}

export function TodayCard({ schedule }: TodayCardProps) {
  const day = todayKey();
  // The week has no Friday entry unless a class is held then.
  const sessions = (day && schedule.week[day]) || [];

  return (
    <SectionCard title="Today">
      {sessions.length === 0 ? (
        <ListEmptyState
          size="compact"
          icon={CalendarOff}
          message="No classes today."
          className="m-0"
        />
      ) : (
        <ul className="flex flex-col gap-3.5">
          {sessions.map((session) => (
            <li
              key={`${session.courseCode}-${session.type}`}
              className="flex items-center gap-3"
            >
              <span
                aria-hidden="true"
                className={cn(
                  "w-1.5 self-stretch rounded-sm",
                  SLOT_BAR_CLASS[courseSlot(schedule, session.courseCode)],
                )}
              />
              <span className="flex flex-col">
                <span className="text-[15px] font-semibold">
                  {session.courseCode} · {session.courseName}
                </span>
                <span className="text-[13px] text-muted-foreground">
                  {formatClockRange(session.startTime, session.endTime)} ·{" "}
                  <RoomLink room={session.room} />
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </SectionCard>
  );
}
