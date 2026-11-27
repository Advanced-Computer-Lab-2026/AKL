import { TriangleAlert } from "lucide-react";

import { cn } from "@/lib/utils";

import { type ScheduleSession, type ScheduleView } from "../types";
import {
  visibleScheduleDays,
  courseSlot,
  DAY_LABEL,
  SLOT_CLASS,
  slotsOverlap,
  todayKey,
  toHours,
} from "../utils";
import { formatClockRange } from "@/lib/dateTime";

/** The university's class periods (24h start and end hours); the axis shows these, not clock hours. */
const PERIODS = [
  ["08:15", "09:45"],
  ["10:00", "11:30"],
  ["11:45", "13:15"],
  ["13:45", "15:15"],
  ["15:45", "17:15"],
] as const;
const PERIOD_HOURS = [
  [8.25, 9.75],
  [10, 11.5],
  [11.75, 13.25],
  [13.75, 15.25],
  [15.75, 17.25],
];

/** Axis position in periods (0-5); breaks between periods collapse onto the next period's edge. */
function periodPosition(hours: number) {
  for (const [i, [s, e]] of PERIOD_HOURS.entries()) {
    if (hours < s) return i;
    if (hours <= e) return i + (hours - s) / (e - s);
  }
  return PERIOD_HOURS.length;
}

const typeLabel = (type: string, short = false) =>
  short
    ? type.slice(0, 3)[0] + type.slice(1, 3).toLowerCase()
    : type[0] + type.slice(1).toLowerCase();

/** Lane of each session, so overlapping ones stack within the day's row instead of covering each other. */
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

/** Days run down the side and hours across the top. */
export function WeekGrid({
  schedule,
  highlightOverlaps = false,
}: WeekGridProps) {
  const today = todayKey();
  const days = visibleScheduleDays(schedule);

  const hourCount = PERIODS.length;
  const percent = (value: number) => `${(value / hourCount) * 100}%`;

  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-x-auto">
      <div
        style={{ minWidth: `${hourCount * 8 + 5}rem` }}
        className="flex min-h-0 flex-1 flex-col"
      >
        <div className="flex shrink-0">
          <div className="w-20 shrink-0" />
          {PERIODS.map(([from, to]) => (
            <div
              key={from}
              className="flex-1 pl-1 text-xs text-muted-foreground"
            >
              {formatClockRange(from, to)}
            </div>
          ))}
        </div>

        <div className="mt-2 flex flex-1 flex-col gap-1">
          {days.map((day) => {
            const daySessions = schedule.week[day] ?? [];
            const lanes = layoutLanes(daySessions);
            const laneCount = Math.max(
              1,
              ...[...lanes.values()].map((l) => l.count),
            );
            return (
              <div
                key={day}
                style={{ minHeight: `${Math.max(5, laneCount * 3.5)}rem` }}
                className="flex flex-1"
              >
                <div className="flex w-20 shrink-0 items-start">
                  <span
                    className={cn(
                      "rounded-lg px-3 py-1.5 text-sm font-semibold",
                      day === today && "bg-primary text-primary-foreground",
                    )}
                  >
                    {DAY_LABEL[day]}
                  </span>
                </div>
                <div
                  style={{
                    backgroundImage: `repeating-linear-gradient(to right, transparent 0, transparent calc(${percent(1)} - 1px), color-mix(in srgb, var(--border) 50%, transparent) calc(${percent(1)} - 1px), color-mix(in srgb, var(--border) 50%, transparent) ${percent(1)})`,
                  }}
                  className="relative flex-1"
                >
                  {daySessions.map((session) => {
                    const from = periodPosition(toHours(session.startTime));
                    const length =
                      periodPosition(toHours(session.endTime)) - from;
                    const { lane, count } = lanes.get(session)!;
                    const short = count > 1;
                    const isOverlap =
                      highlightOverlaps &&
                      daySessions.some(
                        (other) =>
                          other !== session && slotsOverlap(session, other),
                      );
                    return (
                      <div
                        key={`${session.courseCode}-${session.type}-${session.groupNumber}-${session.startTime}-${session.room}`}
                        style={{
                          top: `calc(${(lane / count) * 100}% + 2px)`,
                          height: `calc(${100 / count}% - 4px)`,
                          left: `calc(${percent(from)} + 2px)`,
                          width: `calc(${percent(length)} - 4px)`,
                        }}
                        title={`${session.courseCode} ${typeLabel(session.type)} · ${session.room} · ${formatClockRange(session.startTime, session.endTime)}`}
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
                        {!short && (
                          <span className="line-clamp-2 text-xs">
                            {session.courseName}
                          </span>
                        )}
                        <span className="truncate text-xs">
                          {typeLabel(session.type, short)} · {session.room}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
