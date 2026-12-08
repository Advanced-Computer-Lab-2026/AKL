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

import { SessionLocator } from "./SessionLocator";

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
  /** Fit comparison popups while keeping the same calendar and course colours. */
  fit?: boolean;
  /** With `fit`, keeps the text inside the slots at its normal size. */
  fullText?: boolean;
  /** Clicking a class opens a View location button to its room (the student's own schedule only). */
  locateRooms?: boolean;
}

/** Days run down the side and hours across the top. */
export function WeekGrid({
  schedule,
  highlightOverlaps = false,
  fit = false,
  fullText = false,
  locateRooms = false,
}: WeekGridProps) {
  const smallText = fit && !fullText;
  const today = todayKey();
  const days = visibleScheduleDays(schedule);

  const hourCount = PERIODS.length;
  const percent = (value: number) => `${(value / hourCount) * 100}%`;

  return (
    <div
      className={cn(
        "relative flex min-h-0 flex-1 flex-col",
        fit ? "min-w-0" : "overflow-x-auto",
      )}
    >
      <div
        style={fit ? undefined : { minWidth: `${hourCount * 8 + 5}rem` }}
        className="flex min-h-0 flex-1 flex-col"
      >
        <div className="flex shrink-0">
          <div className={fit ? "w-8 shrink-0 sm:w-10" : "w-20 shrink-0"} />
          {PERIODS.map(([from, to]) => (
            <div
              key={from}
              className={cn(
                "min-w-0 flex-1 pl-1 text-muted-foreground",
                fit ? "text-[10px] leading-3" : "text-xs",
              )}
              title={formatClockRange(from, to)}
            >
              {fit ? (
                <>
                  {from}
                  <br />
                  {to}
                </>
              ) : (
                formatClockRange(from, to)
              )}
            </div>
          ))}
        </div>

        <div
          className={cn("mt-2 flex flex-1 flex-col gap-1", fit && "min-h-0")}
        >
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
                style={
                  fit
                    ? undefined
                    : { minHeight: `${Math.max(5, laneCount * 3.5)}rem` }
                }
                className={cn("flex flex-1", fit && "min-h-0")}
              >
                <div
                  className={cn(
                    "flex shrink-0 items-start",
                    fit ? "w-8 sm:w-10" : "w-20",
                  )}
                >
                  <span
                    className={cn(
                      "rounded-lg font-semibold",
                      fit
                        ? "px-1 py-0.5 text-[10px] sm:text-xs"
                        : "px-3 py-1.5 text-sm",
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
                  className="relative min-w-0 flex-1"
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
                    const blockProps = {
                      style: {
                        top: `calc(${(lane / count) * 100}% + 2px)`,
                        height: `calc(${100 / count}% - 4px)`,
                        left: `calc(${percent(from)} + 2px)`,
                        width: `calc(${percent(length)} - 4px)`,
                      },
                      title: `${session.courseCode} ${typeLabel(session.type)} · ${session.room} · ${formatClockRange(session.startTime, session.endTime)}${fit ? ` · ${session.courseName}` : ""}`,
                      className: cn(
                        "absolute flex flex-col overflow-hidden rounded-lg",
                        smallText ? "px-1 py-0.5" : "px-2",
                        !smallText && (fit ? "py-0.5" : "py-1.5"),
                        SLOT_CLASS[courseSlot(schedule, session.courseCode)],
                        isOverlap &&
                          "ring-2 ring-inset ring-destructive outline-2 outline-destructive",
                      ),
                    };
                    const content = (
                      <>
                        {isOverlap && (
                          <TriangleAlert
                            aria-label="Overlaps another session"
                            className="absolute right-1 top-1 size-4 rounded-full bg-destructive p-0.5 text-white"
                          />
                        )}
                        <span
                          className={cn(
                            "font-semibold",
                            smallText
                              ? "truncate text-[10px] leading-3 sm:text-[11px]"
                              : "text-[13px]",
                          )}
                        >
                          {session.courseCode}
                        </span>
                        {!short && !smallText && (
                          <span
                            className={cn(
                              "text-xs",
                              // A fitted row has room for one line, none on very short windows.
                              fit
                                ? "shrink-0 truncate [@media(max-height:650px)]:hidden"
                                : "line-clamp-2",
                            )}
                          >
                            {session.courseName}
                          </span>
                        )}
                        <span
                          className={cn(
                            "truncate",
                            smallText
                              ? "text-[9px] leading-3 sm:text-[10px]"
                              : "text-xs",
                          )}
                        >
                          {typeLabel(session.type, short)} · {session.room}
                        </span>
                      </>
                    );
                    const key = `${session.courseCode}-${session.type}-${session.groupNumber}-${session.startTime}-${session.room}`;
                    return locateRooms ? (
                      <SessionLocator
                        key={key}
                        session={session}
                        {...blockProps}
                      >
                        {content}
                      </SessionLocator>
                    ) : (
                      <div key={key} {...blockProps}>
                        {content}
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
