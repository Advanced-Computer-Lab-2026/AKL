import { ListEmptyState } from "@/components/ListEmptyState";
import { RoomLink } from "@/components/RoomLink";
import { SectionCard } from "@/components/SectionCard";
import { formatClock, formatClockRange } from "@/lib/dateTime";
import { cn } from "@/lib/utils";

import type { ScheduleSession, ScheduleView } from "../types";
import { courseSlot, SLOT_BAR_CLASS, todayKey } from "../utils";

interface TodayTimelineProps {
  /** null when there is no schedule yet */
  schedule: ScheduleView | null;
}

function freeLabel(sessions: ScheduleSession[]) {
  if (sessions.length === 0) return "No classes today";
  const lastEnd = sessions.map((s) => s.endTime).sort()[sessions.length - 1];
  return `Free after ${formatClock(lastEnd)}`;
}

/** Today's classes joined by a line, ending in a diamond for the free time. */
export function TodayTimeline({ schedule }: TodayTimelineProps) {
  const day = todayKey();
  const sessions = [...((day && schedule?.week[day]) || [])].sort((a, b) =>
    a.startTime.localeCompare(b.startTime),
  );

  const now = new Date().toTimeString().slice(0, 5);
  const next = sessions.find((session) => session.endTime > now);

  return (
    <SectionCard title="Today" className="flex flex-col">
      {!schedule || sessions.length === 0 ? (
        <ListEmptyState
          size="compact"
          message="No classes today."
          className="m-0 flex-1 py-2"
        />
      ) : (
        <ol className="flex flex-col">
          {sessions.map((session) => (
            <li
              key={`${session.courseCode}-${session.type}-${session.startTime}`}
              className="flex gap-3.5"
            >
              <span
                aria-hidden="true"
                className="flex flex-col items-center pt-1"
              >
                <span
                  className={cn(
                    "size-3.5 shrink-0 rounded-full border border-border",
                    session === next && "ring-4 ring-ring/35",
                    SLOT_BAR_CLASS[courseSlot(schedule, session.courseCode)],
                  )}
                />
                <span className="w-0.5 flex-1 bg-border" />
              </span>
              <span className="flex min-w-0 flex-col pb-4">
                <span className="text-xs font-semibold text-muted-foreground tabular-nums">
                  {formatClockRange(session.startTime, session.endTime)}
                  {session === next && " · Next"}
                </span>
                <span className="text-base font-semibold">
                  {session.courseCode} · {session.courseName}
                </span>
                <span className="text-sm">
                  <RoomLink room={session.room} />
                </span>
              </span>
            </li>
          ))}
          <li className="flex items-center gap-3.5">
            <span
              aria-hidden="true"
              className="mx-0.5 size-2.5 shrink-0 rotate-45 bg-pill-urgent"
            />
            <span className="text-base font-semibold">
              {freeLabel(sessions)}
            </span>
          </li>
        </ol>
      )}
    </SectionCard>
  );
}
