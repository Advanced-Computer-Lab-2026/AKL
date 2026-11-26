import type * as React from "react";

import {
  nextSession,
  TodayTimeline,
  UpNextCard,
  useMySchedule,
  WeekCard,
  type ScheduleView,
} from "@/features/schedule";
import { useApiResource, type ResourceState } from "@/hooks/useApiResource";

import { fetchMyTerm } from "../api";
import { isTeachingDay, teachingWeek } from "../teachingWeek";
import type { NeedsYouItem, TermDates } from "../types";
import { AnnouncementsCard } from "./AnnouncementsCard";
import { DashboardHeader } from "./DashboardHeader";
import { DueSoonList } from "./DueSoonList";
import { ResourceCard } from "./ResourceCard";

type NeedsState = ResourceState<{ items: NeedsYouItem[] }>;

interface DashboardViewProps {
  needs: NeedsState;
  onRetryNeeds: () => void;
  noScheduleMessage: string;
  /** Under "Due soon". */
  footer?: React.ReactNode;
}

/** The next class, unless it falls outside the teaching period. */
function taughtSession(term: TermDates | null, schedule: ScheduleView | null) {
  const upcoming = schedule && nextSession(schedule.week);
  if (!upcoming || !term) return null;
  const { teachingStart, teachingEnd } = term;
  return isTeachingDay(teachingStart, teachingEnd, upcoming.date)
    ? upcoming
    : null;
}

function dateLine(term: TermDates | null) {
  const today = new Date().toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  const current = term && teachingWeek(term.teachingStart, term.teachingEnd);
  return current
    ? `${today} · Week ${current.week} of ${current.total}`
    : today;
}

const plural = (count: number, one: string, many: string) =>
  `${count} ${count === 1 ? one : many}`;

function weekSummary(schedule: ScheduleView, needs: NeedsState) {
  const classes = Object.values(schedule.week).flat().length;
  if (needs.status !== "ready") return plural(classes, "class", "classes");
  const deadlines = needs.data.items.filter((item) => item.deadline).length;
  return `${plural(classes, "class", "classes")} · ${plural(deadlines, "deadline", "deadlines")}`;
}

/** The draft's layout: header, "Up next" and the week, then three cards. */
export function DashboardView({
  needs,
  onRetryNeeds,
  noScheduleMessage,
  footer,
}: DashboardViewProps) {
  const mine = useMySchedule();
  const term = useApiResource(fetchMyTerm);

  if (
    mine.state.status === "loading" ||
    mine.state.status === "error" ||
    term.state.status !== "ready"
  ) {
    const failed = mine.state.status === "error" ? mine.state : term.state;
    return (
      <ResourceCard<never>
        title="Your week"
        state={failed.status === "error" ? failed : { status: "loading" }}
        onRetry={() => {
          mine.reload();
          term.reload();
        }}
      >
        {() => null}
      </ResourceCard>
    );
  }

  const schedule = mine.state.status === "ready" ? mine.state.schedule : null;
  const dates = term.state.data;

  return (
    <div className="flex min-h-full flex-col gap-5">
      <DashboardHeader subtitle={dateLine(dates)} />
      <div className="grid flex-1 gap-5 lg:grid-cols-3 lg:grid-rows-[auto_1fr]">
        <UpNextCard
          upcoming={taughtSession(dates, schedule)}
          emptyMessage={
            schedule ? "No upcoming classes" : "No classes to show yet"
          }
          className="lg:col-span-2"
        />
        <WeekCard
          schedule={schedule}
          summary={schedule ? weekSummary(schedule, needs) : noScheduleMessage}
        />
        <TodayTimeline schedule={schedule} />
        <ResourceCard title="Due soon" state={needs} onRetry={onRetryNeeds}>
          {({ items }) => (
            <>
              <DueSoonList items={items} />
              {footer}
            </>
          )}
        </ResourceCard>
        <AnnouncementsCard />
      </div>
    </div>
  );
}
