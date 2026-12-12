import { Lock, MapPin, Video } from "lucide-react";

import { RoomLink } from "@/components/RoomLink";

import { isLink, MODE_LABEL } from "../labels";
import type { SessionMode } from "../types";

interface SessionPlaceProps {
  mode: SessionMode;
  /** Null when the student may not see it yet (an online link before joining). */
  location: string | null;
  /** Leave out the room or camera icon, when the row around it already shows one. */
  hideIcon?: boolean;
}

/** Where a session happens: a room (linked to the campus map) or a meeting link. */
export function SessionPlace({ mode, location, hideIcon = false }: SessionPlaceProps) {
  const Icon = mode === "ONLINE" ? Video : MapPin;
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5">
      {!hideIcon && <Icon aria-hidden="true" className="size-3.5 shrink-0" />}
      {location === null ? (
        <span className="inline-flex items-center gap-1">
          {MODE_LABEL[mode]}
          <Lock aria-hidden="true" className="size-3" />
          <span className="sr-only">,</span> link shown once you join
        </span>
      ) : isLink(location) ? (
        <a
          href={location}
          target="_blank"
          rel="noreferrer noopener"
          className="truncate underline decoration-dotted underline-offset-2 hover:decoration-solid"
        >
          Join the meeting
        </a>
      ) : (
        <span className="truncate">
          <RoomLink room={location} />
        </span>
      )}
    </span>
  );
}
