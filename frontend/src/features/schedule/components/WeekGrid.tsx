import { TriangleAlert } from "lucide-react";

import { cn } from "@/lib/utils";

import { type ScheduleSession, type ScheduleView } from "../types";
import {
  visibleScheduleDays,
  courseSlot,
  DAY_LABEL,
  hourRange,
  SLOT_CLASS,
  slotsOverlap,
  todayKey,
  toHours,
} from "../utils";

const MIN_HOUR_REM = 3;

const typeLabel = (type: string, short = false) =>
  short
    ? type.slice(0, 3)[0] + type.slice(1, 3).toLowerCase()
    : type[0] + type.slice(1).toLowerCase();

/** Side-by-side lane of each session, so overlapping ones share the width instead of covering each other. */
function layoutLanes(sessions: ScheduleSession[]) {
  const lanes = new Map<ScheduleSession, { lane: number; count: number }>();
  let cluster: ScheduleSession[] = [];
  let clusterEnd = 0;
  const flush = () => {
    const count = Math.max(0, ...cluster.map((s) => lanes.get(s)!.lane + 1));
    for (const s of cluster) lanes.set(s, { ...lanes.get(s)!, count });
    cluster = [];
  };
  for (const session of sessions) {
    if (cluster.length > 0 && toHours(session.startTime) >= clusterEnd) flush();
    const taken = new Set(
      cluster
        .filter((s) => toHours(s.endTime) > toHours(session.startTime))
        .map((s) => lanes.get(s)!.lane),
    );
    let lane = 0;
    while (taken.has(lane)) lane += 1;
    lanes.set(session, { lane, count: 1 });
    cluster.push(session);
    clusterEnd = Math.max(clusterEnd, toHours(session.endTime));
  }
  flush();
  return lanes;
}

interface WeekGridProps {
  schedule: Pick<ScheduleView, "week" | "courses">;
  /** Outlines sessions that share time with another one in red. */
  highlightOverlaps?: boolean;
}

export function WeekGrid({
  schedule,
  highlightOverlaps = false,
}: WeekGridProps) {
  const { start, end } = hourRange(schedule);
  const hours = Array.from({ length: end - start }, (_, i) => start + i);
  const today = todayKey();
  const days = visibleScheduleDays(schedule);

  const hourCount = hours.length;
  const percent = (value: number) => `${(value / hourCount) * 100}%`;

  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-x-auto">
      <div className="flex min-h-0 min-w-[640px] flex-1 flex-col">
        <div className="flex shrink-0">
          <div className="w-12 shrink-0" />
          {days.map((day) => (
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
          style={{
            minHeight: `${hourCount * MIN_HOUR_REM}rem`,
          }}
          className="mt-2 flex flex-1"
        >
          <div className="flex w-12 shrink-0 flex-col">
            {hours.map((hour) => (
              <div key={hour} className="flex-1 text-xs text-muted-foreground">
                {hour}:00
              </div>
            ))}
          </div>
          {days.map((day) => {
            const lanes = layoutLanes(schedule.week[day]);
            return (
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
                  const { lane, count } = lanes.get(session)!;
                  const short = count > 1;
                  const isOverlap =
                    highlightOverlaps &&
                    schedule.week[day].some(
                      (other) =>
                        other !== session && slotsOverlap(session, other),
                    );
                  return (
                    <div
                      key={`${session.courseCode}-${session.type}-${session.groupNumber}-${session.startTime}-${session.room}`}
                      style={{
                        left: `calc(${(lane / count) * 100}% + 4px)`,
                        width: `calc(${100 / count}% - 8px)`,
                        top: `calc(${percent(from - start)} + 2px)`,
                        height: `calc(${percent(length)} - 4px)`,
                      }}
                      title={`${session.courseCode} ${typeLabel(session.type)} · ${session.room} · ${session.startTime}–${session.endTime}`}
                      className={cn(
                        "absolute flex flex-col overflow-hidden rounded-lg",
                        "px-2 py-1.5",
                        SLOT_CLASS[courseSlot(schedule, session.courseCode)],
                        isOverlap &&
                          "ring-2 ring-inset ring-destructive outline-2 outline-destructive",
                      )}
                    >
                      {isOverlap && (
                        <TriangleAlert
                          aria-label="Overlaps another session"
                          className="absolute right-1 top-1 size-4 rounded-full bg-destructive p-0.5 text-white"
                        />
                      )}
                      <span className="text-[13px] font-semibold">
                        {session.courseCode}
                      </span>
                      {length > 1 && count === 1 && (
                        <span
                          className={cn(
                            "text-xs",
                            length >= 2 ? "line-clamp-2" : "truncate",
                          )}
                        >
                          {session.courseName}
                        </span>
                      )}
                      <span className="truncate text-xs">
                        {typeLabel(session.type, short)} · {session.room}
                        {!short && (
                          <span className="tabular-nums">
                            {" "}
                            · {session.startTime}–{session.endTime}
                          </span>
                        )}
                      </span>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
