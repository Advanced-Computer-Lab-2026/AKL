import { Users } from "lucide-react";
import type * as React from "react";
import { Link } from "react-router";

import { StatusPill } from "@/components/StatusPill";
import { peerSessionPath, peerTutorPath } from "@/lib/routes";
import { cn } from "@/lib/utils";

import { durationLabel, PHASE_LABEL, PHASE_TONE, sessionTimes } from "../labels";
import type { PeerSession } from "../types";
import { CourseChip } from "./CourseChip";
import { SessionDate } from "./SessionDate";
import { SessionPlace } from "./SessionPlace";

interface SessionCardProps {
  session: PeerSession;
  /** Hide "with <tutor>", e.g. on the tutor's own page. */
  hideTutor?: boolean;
  /** Buttons at the right: join, leave, rate. */
  action?: React.ReactNode;
  /** Extra line under the details, e.g. the student's rating. */
  footer?: React.ReactNode;
}

/** One session in a list: its date, title, course, time, place, tutor and seats. */
export function SessionCard({ session, hideTutor = false, action, footer }: SessionCardProps) {
  const isOver = session.phase === "ENDED" || session.phase === "CANCELLED";
  return (
    <li
      className={cn(
        "flex flex-col gap-4 rounded-2xl border border-border bg-card p-4 sm:flex-row sm:items-center motion-safe:animate-row-in",
        session.phase === "CANCELLED" && "border-dashed",
      )}
    >
      <div className="flex min-w-0 flex-1 gap-4">
        <SessionDate startsAt={session.startsAt} isMuted={isOver} />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <CourseChip course={session.course} />
            {session.phase !== "UPCOMING" && (
              <StatusPill tone={PHASE_TONE[session.phase]}>{PHASE_LABEL[session.phase]}</StatusPill>
            )}
            {session.isMine && <StatusPill tone="active">You're tutoring</StatusPill>}
            {session.isJoined && !session.isMine && <StatusPill tone="on">Joined</StatusPill>}
          </div>
          <Link
            to={peerSessionPath(session.id)}
            className={cn(
              "w-fit rounded-sm font-heading text-lg leading-snug font-semibold outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50",
              session.phase === "CANCELLED" && "line-through decoration-1",
            )}
          >
            {session.title}
          </Link>
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
            <span className="tabular-nums">
              {sessionTimes(session.startsAt, session.endsAt)} · {durationLabel(session.durationMinutes)}
            </span>
            <SessionPlace mode={session.mode} location={session.location} />
          </p>
          {!hideTutor && !session.isMine && (
            <p className="text-sm">
              with{" "}
              <Link
                to={peerTutorPath(session.offerId)}
                className="font-semibold underline-offset-2 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                {session.tutor.fullName}
              </Link>
            </p>
          )}
          {footer}
        </div>
      </div>
      <div className="flex shrink-0 items-center justify-between gap-3 sm:flex-col sm:items-end">
        {!isOver && (
          <span
            className={cn(
              "inline-flex items-center gap-1.5 text-sm tabular-nums",
              // A full session is only a warning to someone who could still join it.
              session.seatsLeft === 0 && !session.isJoined && !session.isMine
                ? "text-destructive"
                : "text-muted-foreground",
            )}
          >
            <Users aria-hidden="true" className="size-4" />
            {session.seatsLeft === 0
              ? session.isJoined || session.isMine
                ? `All ${session.capacity} seats taken`
                : "No seats left"
              : `${session.seatsLeft} of ${session.capacity} seats left`}
          </span>
        )}
        {action}
      </div>
    </li>
  );
}
