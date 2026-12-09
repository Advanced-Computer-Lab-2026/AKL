import { Mail } from "lucide-react";

import { ListEmptyState } from "@/components/ListEmptyState";

import { studentLine } from "../labels";
import type { SessionAttendee } from "../types";
import { PeerAvatar } from "./PeerAvatar";

interface AttendeeListProps {
  attendees: SessionAttendee[];
}

/** Who joined a session, for its tutor, with a way to email each of them. */
export function AttendeeList({ attendees }: AttendeeListProps) {
  if (!attendees.length) {
    return (
      <ListEmptyState size="compact" className="m-0" message="Nobody has joined yet." />
    );
  }
  return (
    <ul className="flex flex-col divide-y divide-border">
      {attendees.map((attendee) => (
        <li key={attendee.id} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
          <PeerAvatar fullName={attendee.fullName} size="sm" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{attendee.fullName}</p>
            <p className="text-xs text-muted-foreground">{studentLine(attendee)}</p>
          </div>
          <a
            href={`mailto:${attendee.email}`}
            aria-label={`Email ${attendee.fullName}`}
            title={attendee.email}
            className="grid size-8 place-items-center rounded-control text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <Mail aria-hidden="true" className="size-4" />
          </a>
        </li>
      ))}
    </ul>
  );
}
