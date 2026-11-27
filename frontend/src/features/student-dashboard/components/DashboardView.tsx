import {
  nextSession,
  TodayTimeline,
  UpNextCard,
  useMySchedule,
  type ScheduleView,
} from "@/features/schedule";
import { useApiResource } from "@/hooks/useApiResource";

import { fetchMyTerm } from "../api";
import { isTeachingDay, teachingWeek } from "../teachingWeek";
import type { TermDates } from "../types";
import { NotificationsCard } from "./AnnouncementsCard";
import { DashboardHeader } from "./DashboardHeader";
import { ResourceCard } from "./ResourceCard";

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

/** Student dashboard layout: header, full-width "Up next", then two equal cards below. */
export function DashboardView() {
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
      <div className="grid flex-1 gap-5 md:grid-cols-2 md:grid-rows-[auto_1fr]">
        <UpNextCard
          upcoming={taughtSession(dates, schedule)}
          emptyMessage={
            schedule ? "No upcoming classes" : "No classes to show yet"
          }
          className="md:col-span-2"
        />
        <TodayTimeline schedule={schedule} />
        <NotificationsCard />
      </div>
    </div>
  );
}
