import { ChevronRight, MapPin, Users, Video } from "lucide-react";
import { Link } from "react-router";

import { peerSessionPath } from "@/lib/routes";
import { cn } from "@/lib/utils";

import { MODE_LABEL, sessionDay, sessionTimes } from "../labels";
import type { PeerSession } from "../types";

interface CourseSessionRowProps {
  session: PeerSession;
}

/**
 * One upcoming session inside its course's card; the whole row opens the session to manage it, so
 * the place is plain text here (the room and meeting links are on the session's page).
 */
export function CourseSessionRow({ session }: CourseSessionRowProps) {
  const isFull = session.seatsLeft === 0;
  const PlaceIcon = session.mode === "ONLINE" ? Video : MapPin;
  return (
    <li>
      <Link
        to={peerSessionPath(session.id)}
        className="group flex items-center gap-3 rounded-large px-3 py-2.5 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="truncate font-semibold group-hover:underline">{session.title}</span>
          <span className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-sm text-muted-foreground">
            <span className="tabular-nums">
              {sessionDay(session.startsAt)} · {sessionTimes(session.startsAt, session.endsAt)}
            </span>
            <span className="inline-flex min-w-0 items-center gap-1.5">
              <PlaceIcon aria-hidden="true" className="size-3.5 shrink-0" />
              <span className="truncate">
                {session.mode === "ONLINE" ? MODE_LABEL.ONLINE : session.location}
              </span>
            </span>
          </span>
        </div>
        <span
          className={cn(
            "inline-flex shrink-0 items-center gap-1.5 text-sm tabular-nums",
            isFull ? "font-semibold text-foreground" : "text-muted-foreground",
          )}
        >
          <Users aria-hidden="true" className="size-4" />
          {session.attendeeCount}/{session.capacity}
          <span className="sr-only">{isFull ? " seats taken, full" : " seats taken"}</span>
        </span>
        <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
      </Link>
    </li>
  );
}
