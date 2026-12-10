import { DetailTile } from "@/components/DetailTile";

import { durationLabel, sessionDay, sessionTimes } from "../labels";
import type { SessionDetail } from "../types";
import { SessionPlace } from "./SessionPlace";

interface SessionFactsProps {
  session: SessionDetail;
}

/** When, how long, where and how many seats, as the app's detail tiles. */
export function SessionFacts({ session }: SessionFactsProps) {
  const isOver = session.phase === "ENDED" || session.phase === "CANCELLED";
  return (
    <dl className="grid gap-3 sm:grid-cols-2">
      <DetailTile label="When">
        <span className="tabular-nums">
          {sessionDay(session.startsAt)}
          <br />
          {sessionTimes(session.startsAt, session.endsAt)}
        </span>
      </DetailTile>
      <DetailTile label="Length">{durationLabel(session.durationMinutes)}</DetailTile>
      <DetailTile label="Where">
        <SessionPlace mode={session.mode} location={session.location} />
      </DetailTile>
      <DetailTile label={isOver ? "Attended" : "Seats"}>
        <span className="tabular-nums">
          {isOver
            ? `${session.attendeeCount} of ${session.capacity}`
            : `${session.seatsLeft} left of ${session.capacity}`}
        </span>
      </DetailTile>
    </dl>
  );
}
