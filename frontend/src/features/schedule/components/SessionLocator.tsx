import { MapPin } from "lucide-react";
import type * as React from "react";
import { Link } from "react-router";

import { buttonVariants } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import { campusMapPath, parseRoomCode } from "@/lib/campusRooms";
import { formatClockRange } from "@/lib/dateTime";
import { cn } from "@/lib/utils";

import type { ScheduleSession } from "../types";
import { DAY_LABEL } from "../utils";

interface SessionLocatorProps {
  session: ScheduleSession;
  /** The block's look and place, exactly as the grid draws a plain block. */
  className: string;
  style: React.CSSProperties;
  title: string;
  children: React.ReactNode;
}

/**
 * A class block that can be clicked: it opens a small card beside it with the
 * class and a View location button to the room on the campus map.
 */
export function SessionLocator({
  session,
  className,
  style,
  title,
  children,
}: SessionLocatorProps) {
  const canLocate = parseRoomCode(session.room) !== null;
  const type = session.type[0] + session.type.slice(1).toLowerCase();

  return (
    <Popover>
      <PopoverTrigger
        style={style}
        title={title}
        className={cn(
          className,
          "cursor-pointer text-start outline-none hover:brightness-95 focus-visible:ring-3 focus-visible:ring-ring/50 data-popup-open:ring-3 data-popup-open:ring-ring/50",
        )}
      >
        {children}
      </PopoverTrigger>
      <PopoverContent side="inline-end" align="start" className="w-64 gap-3">
        <PopoverHeader>
          <PopoverTitle className="font-semibold">
            {session.courseCode} · {session.courseName}
          </PopoverTitle>
          <PopoverDescription className="tabular-nums">
            {type} · {DAY_LABEL[session.day]}{" "}
            {formatClockRange(session.startTime, session.endTime)} · Room{" "}
            {session.room}
          </PopoverDescription>
        </PopoverHeader>
        {canLocate ? (
          <Link
            to={campusMapPath(session.room)}
            className={buttonVariants({ size: "lg" })}
          >
            <MapPin aria-hidden="true" />
            View location
          </Link>
        ) : (
          <p className="text-muted-foreground">
            {session.room} isn't on the campus map yet.
          </p>
        )}
      </PopoverContent>
    </Popover>
  );
}
