import { Link } from "react-router";

import { campusMapPath, parseRoomCode } from "@/lib/campusRooms";
import { cn } from "@/lib/utils";

interface RoomLinkProps {
  room: string;
  className?: string;
}

/**
 * A room that opens on the campus map. Rooms the map can't place, such as
 * labs named in words, stay plain text.
 */
export function RoomLink({ room, className }: RoomLinkProps) {
  if (!parseRoomCode(room)) return room;

  return (
    <Link
      to={campusMapPath(room)}
      title={`Show ${room} on the campus map`}
      className={cn(
        "rounded-sm underline decoration-dotted underline-offset-2 outline-none hover:decoration-solid focus-visible:ring-3 focus-visible:ring-ring/50",
        className,
      )}
    >
      {room}
    </Link>
  );
}
