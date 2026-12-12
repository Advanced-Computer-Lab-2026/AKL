import { CalendarDays, Clock, MapPin, Users, Video } from "lucide-react";
import type * as React from "react";

import { durationLabel, sessionDay, sessionTimes } from "../labels";
import type { SessionDetail } from "../types";
import { SessionPlace } from "./SessionPlace";

interface SessionFactsProps {
  session: SessionDetail;
}

/** One line of the box: an icon, a label and its value. */
function Fact({ icon: Icon, label, children }: { icon: typeof Clock; label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 px-4 py-3">
      <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
      <dt className="w-20 shrink-0 text-sm text-muted-foreground">{label}</dt>
      <dd className="min-w-0 flex-1 font-semibold break-words">{children}</dd>
    </div>
  );
}

/** When, how long, where and how many seats, together in one box. */
export function SessionFacts({ session }: SessionFactsProps) {
  const isOver = session.phase === "ENDED" || session.phase === "CANCELLED";
  return (
    <dl className="divide-y divide-border rounded-xl bg-muted">
      <Fact icon={CalendarDays} label="When">
        <span className="tabular-nums">
          {sessionDay(session.startsAt)}, {sessionTimes(session.startsAt, session.endsAt)}
        </span>
      </Fact>
      <Fact icon={Clock} label="Length">
        {durationLabel(session.durationMinutes)}
      </Fact>
      <Fact icon={session.mode === "ONLINE" ? Video : MapPin} label="Where">
        <SessionPlace mode={session.mode} location={session.location} hideIcon />
      </Fact>
      <Fact icon={Users} label={isOver ? "Attended" : "Seats"}>
        <span className="tabular-nums">
          {isOver
            ? `${session.attendeeCount} of ${session.capacity}`
            : `${session.seatsLeft} left of ${session.capacity}`}
        </span>
      </Fact>
    </dl>
  );
}
