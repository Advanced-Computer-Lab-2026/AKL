import {
  nextSession,
  TodayTimeline,
  UpNextCard,
  useMySchedule,
  type ScheduleView,
} from "@/features/schedule";
import { useApiResource } from "@/hooks/useApiResource";
import { useAuth } from "@/hooks/useAuth";

import { fetchMyTerm } from "../api";
import { isTeachingDay, teachingWeek } from "../teachingWeek";
import type { TermDates } from "../types";
import { NotificationsCard } from "./AnnouncementsCard";
import { DashboardHeader } from "./DashboardHeader";
import { ResourceCard } from "./ResourceCard";
import { StreakCard } from "./StreakCard";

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

/** Student dashboard layout: header, full-width "Up next", then three equal cards below. */
export function DashboardView() {
  const { user } = useAuth();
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
  const streak = user?.studentProfile?.loginStreak ?? 0;

  return (
    <div className="flex flex-1 flex-col gap-4">
      <DashboardHeader subtitle={dateLine(dates)} />
      <div className="grid flex-1 gap-4 md:grid-cols-3 md:grid-rows-[minmax(12.5rem,0.85fr)_minmax(16.5rem,1.15fr)]">
        <UpNextCard
          upcoming={taughtSession(dates, schedule)}
          emptyMessage={
            schedule ? "No upcoming classes" : "No classes to show yet"
          }
          className="md:col-span-3"
        />
        <TodayTimeline schedule={schedule} />
        <NotificationsCard />
        <StreakCard streak={streak} />
      </div>
    </div>
  );
}
