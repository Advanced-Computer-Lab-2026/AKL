import { Link } from "react-router";

import { campusMapPath, parseRoomCode } from "@/lib/campusRooms";
import { formatClockRange } from "@/lib/dateTime";
import { cn } from "@/lib/utils";

import type { UpcomingSession } from "../nextSession";
import { DAY_LABEL, toHours } from "../utils";

interface UpNextCardProps {
  upcoming: UpcomingSession | null;
  /** Shown instead of a class when there is none. */
  emptyMessage: string;
  className?: string;
}

function whenLabel({ isNow, daysAhead, session }: UpcomingSession) {
  if (isNow) return "Now";
  if (daysAhead === 1) return "Tomorrow";
  if (daysAhead > 1) return DAY_LABEL[session.day];
  const now = new Date();
  const minutes = Math.round(
    toHours(session.startTime) * 60 - now.getHours() * 60 - now.getMinutes(),
  );
  return minutes <= 60 ? `in ${minutes} min` : "Later today";
}

/** The dashboard's hero: the class in progress or coming next. */
export function UpNextCard({
  upcoming,
  emptyMessage,
  className,
}: UpNextCardProps) {
  return (
    <section
      aria-label="Up next"
      className={cn(
        "flex min-h-52 flex-col items-start rounded-2xl bg-primary px-7 py-6 text-primary-foreground",
        className,
      )}
    >
      <div className="flex items-center gap-2.5">
        <h2 className="text-sm font-semibold tracking-widest uppercase">
          Up next
        </h2>
        {upcoming && (
          <span className="rounded-full bg-primary-foreground px-3 py-0.5 text-sm font-semibold text-primary">
            {whenLabel(upcoming)}
          </span>
        )}
      </div>

      <p className="mt-3 font-heading text-3xl leading-tight font-semibold">
        {upcoming
          ? `${upcoming.session.courseCode} · ${upcoming.session.courseName}`
          : emptyMessage}
      </p>
      {upcoming && (
        <p className="mt-1.5 text-base tabular-nums">
          {formatClockRange(
            upcoming.session.startTime,
            upcoming.session.endTime,
          )}{" "}
          · Room {upcoming.session.room} · {upcoming.session.type.toLowerCase()}
        </p>
      )}

      <div className="mt-auto flex flex-wrap gap-2.5 pt-5">
        <Link
          to="/student/courses"
          className="flex h-10 items-center rounded-container bg-primary-foreground px-4 text-sm font-semibold text-primary outline-none hover:opacity-90 focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          Course page
        </Link>
        {upcoming && parseRoomCode(upcoming.session.room) && (
          <Link
            to={campusMapPath(upcoming.session.room)}
            className="flex h-10 items-center rounded-container border border-primary-foreground px-4 text-sm font-semibold outline-none hover:bg-primary-foreground/10 focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            Find room {upcoming.session.room}
          </Link>
        )}
      </div>
    </section>
  );
}
