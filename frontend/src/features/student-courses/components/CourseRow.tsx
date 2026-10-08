import { ChevronRight } from "lucide-react";

import type { RegisteredCourse } from "../api";

interface CourseRowProps {
  course: RegisteredCourse;
  /** Opens the course's details; receives the clicked button to return focus to. */
  onSelect: (course: RegisteredCourse, trigger: HTMLElement) => void;
}

/** One course row. The course name opens its lecture, tutorial and lab details. */
export function CourseRow({ course, onSelect }: CourseRowProps) {
  return (
    <tr className="border-t border-border">
      <td className="px-4 py-3 font-semibold whitespace-nowrap">
        {course.courseCode}
      </td>
      <td className="px-4 py-3">
        <button
          type="button"
          aria-haspopup="dialog"
          onClick={(event) => onSelect(course, event.currentTarget)}
          className="group/name -mx-1 inline-flex items-center gap-1 rounded-md px-1 text-left underline decoration-border decoration-2 underline-offset-4 transition-colors outline-none hover:decoration-foreground focus-visible:ring-3 focus-visible:ring-ring/60 motion-reduce:transition-none"
        >
          {course.name}
          <span className="sr-only">, view lecture, tutorial and lab</span>
          <ChevronRight
            aria-hidden="true"
            className="size-4 shrink-0 text-muted-foreground transition-transform group-hover/name:translate-x-0.5 group-hover/name:text-foreground motion-reduce:transition-none"
          />
        </button>
      </td>
      <td className="px-4 py-3 text-right tabular-nums">
        {course.creditHours}
      </td>
    </tr>
  );
}
