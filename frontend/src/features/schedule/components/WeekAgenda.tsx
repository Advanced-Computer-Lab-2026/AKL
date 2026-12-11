import { TriangleAlert } from "lucide-react";
import * as React from "react";

import { formatClockRange } from "@/lib/dateTime";
import { cn } from "@/lib/utils";

import type { Day, ScheduleView } from "../types";
import {
  courseSlot,
  DAY_LABEL,
  SLOT_CLASS,
  slotsOverlap,
  todayKey,
  toHours,
  visibleScheduleDays,
} from "../utils";
import { SessionLocator } from "./SessionLocator";

interface WeekAgendaProps {
  schedule: Pick<ScheduleView, "week" | "courses">;
  /** Tapping a class opens a View location button to its room. */
  locateRooms?: boolean;
  /** Outlines sessions that share time with another one in red. */
  highlightOverlaps?: boolean;
}

const typeLabel = (type: string) => type[0] + type.slice(1).toLowerCase();

/**
 * The week for phones, where the timetable grid would need scrolling sideways:
 * a tab per day, and the chosen day's classes as a list. Same course colours as
 * the grid.
 */
export function WeekAgenda({
  schedule,
  locateRooms = false,
  highlightOverlaps = false,
}: WeekAgendaProps) {
  const today = todayKey();
  const days = visibleScheduleDays(schedule);
  const idBase = React.useId();
  const tabRefs = React.useRef<(HTMLButtonElement | null)[]>([]);

  // Opens on today when it's a school day, otherwise on the first day with classes.
  const [picked, setPicked] = React.useState<Day | null>(null);
  const selected: Day | undefined =
    (picked && days.includes(picked) ? picked : undefined) ??
    (days.includes(today as Day) ? (today as Day) : undefined) ??
    days.find((day) => (schedule.week[day]?.length ?? 0) > 0) ??
    days[0];

  if (!selected) return null;

  const sessions = [...(schedule.week[selected] ?? [])].sort(
    (a, b) => toHours(a.startTime) - toHours(b.startTime),
  );

  const moveFocus = (event: React.KeyboardEvent, index: number) => {
    const last = days.length - 1;
    const next =
      event.key === "ArrowRight"
        ? index === last
          ? 0
          : index + 1
        : event.key === "ArrowLeft"
          ? index === 0
            ? last
            : index - 1
          : event.key === "Home"
            ? 0
            : event.key === "End"
              ? last
              : null;
    if (next === null) return;
    event.preventDefault();
    setPicked(days[next]!);
    tabRefs.current[next]?.focus();
  };

  return (
    <div className="flex flex-col gap-4">
      <div
        role="tablist"
        aria-label="Day"
        className="grid gap-1 rounded-xl bg-muted p-1"
        style={{
          gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))`,
        }}
      >
        {days.map((day, index) => {
          const isSelected = day === selected;
          const count = schedule.week[day]?.length ?? 0;
          return (
            <button
              key={day}
              ref={(el) => {
                tabRefs.current[index] = el;
              }}
              type="button"
              role="tab"
              id={`${idBase}-tab-${day}`}
              aria-selected={isSelected}
              aria-controls={`${idBase}-panel`}
              tabIndex={isSelected ? 0 : -1}
              onClick={() => setPicked(day)}
              onKeyDown={(event) => moveFocus(event, index)}
              className={cn(
                "flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-lg text-sm font-semibold transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                isSelected
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:bg-background/60 hover:text-foreground",
              )}
            >
              {DAY_LABEL[day]}
              {/* A dot per school day, filled when it has classes; today's is a ring. */}
              <span
                aria-hidden="true"
                className={cn(
                  "size-1.5 rounded-full",
                  count === 0 ? "bg-transparent" : "bg-current opacity-70",
                  day === today && "ring-1 ring-current",
                )}
              />
              <span className="sr-only">
                {day === today ? ", today" : ""},{" "}
                {count === 0
                  ? "no classes"
                  : `${count} ${count === 1 ? "class" : "classes"}`}
              </span>
            </button>
          );
        })}
      </div>

      <div
        role="tabpanel"
        id={`${idBase}-panel`}
        aria-labelledby={`${idBase}-tab-${selected}`}
      >
        {sessions.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">
            No classes on {DAY_LABEL[selected]}
            {selected === today ? " (today)" : ""}.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {sessions.map((session) => {
              const isOverlap =
                highlightOverlaps &&
                sessions.some(
                  (other) => other !== session && slotsOverlap(session, other),
                );
              const time = formatClockRange(session.startTime, session.endTime);
              const blockProps = {
                style: {},
                title: `${session.courseCode} ${typeLabel(session.type)} · ${session.room} · ${time}`,
                className: cn(
                  "flex w-full flex-col gap-0.5 rounded-xl px-3.5 py-2.5 text-left",
                  SLOT_CLASS[courseSlot(schedule, session.courseCode)],
                  isOverlap && "ring-2 ring-inset ring-destructive",
                ),
              };
              const content = (
                <>
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="flex items-center gap-1.5 text-sm font-semibold">
                      {isOverlap && (
                        <TriangleAlert
                          aria-label="Overlaps another session"
                          className="size-4 rounded-full bg-destructive p-0.5 text-white"
                        />
                      )}
                      {session.courseCode}
                    </span>
                    <span className="shrink-0 text-xs font-medium tabular-nums">
                      {time}
                    </span>
                  </span>
                  <span className="text-sm leading-snug">
                    {session.courseName}
                  </span>
                  <span className="text-xs opacity-90">
                    {typeLabel(session.type)} · {session.room}
                  </span>
                </>
              );
              const key = `${session.courseCode}-${session.type}-${session.groupNumber}-${session.startTime}-${session.room}`;
              return (
                <li key={key}>
                  {locateRooms ? (
                    <SessionLocator session={session} {...blockProps}>
                      {content}
                    </SessionLocator>
                  ) : (
                    <div {...blockProps}>{content}</div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
