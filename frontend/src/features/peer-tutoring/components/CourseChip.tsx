import { cn } from "@/lib/utils";

import type { PeerCourse } from "../types";

interface CourseChipProps {
  course: PeerCourse;
  /** Also show the course name after the code. */
  withName?: boolean;
  className?: string;
}

/** A course's code as a small pill, with its name as a tooltip (or beside it). */
export function CourseChip({ course, withName = false, className }: CourseChipProps) {
  return (
    <span
      title={withName ? undefined : course.name}
      className={cn(
        "inline-flex max-w-full items-center gap-1.5 rounded-full bg-pill px-2.5 py-0.5 text-xs font-semibold text-pill-foreground",
        className,
      )}
    >
      <span className="whitespace-nowrap tabular-nums">{course.code}</span>
      {withName && <span className="truncate font-normal">{course.name}</span>}
    </span>
  );
}
