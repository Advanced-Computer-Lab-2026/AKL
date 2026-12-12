import { MapPin, Video } from "lucide-react";

import { RoomLink } from "@/components/RoomLink";

import { MODE_LABEL } from "../labels";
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
      {mode === "ONLINE" || location === null ? (
        <span>{MODE_LABEL[mode]} · video call in the session chat</span>
      ) : (
        <span className="truncate">
          <RoomLink room={location} />
        </span>
      )}
    </span>
  );
}
