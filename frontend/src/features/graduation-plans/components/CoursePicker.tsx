import { Ban } from "lucide-react";

import { cn } from "@/lib/utils";

import type { PlanCourse } from "../api";

/** Why a course can't go in the target term, in a short phrase. */
function problemText(course: PlanCourse) {
  return course.problems
    .map((problem) =>
      problem.type === "NOT_OFFERED_IN_SEASON"
        ? `Not offered in ${problem.season.toLowerCase()}`
        : `Needs ${problem.courseCodes.join(", ")} passed first`,
    )
    .join(" · ");
}

interface CoursePickerProps {
  /** The courses on the current page. */
  courses: readonly PlanCourse[];
  selected: ReadonlySet<string>;
  canEdit: boolean;
  onToggle: (courseId: string) => void;
}

/**
 * A checklist of the student's remaining courses. Each row is one click target;
 * courses that can't be placed are greyed out with the reason under the name.
 */
export function CoursePicker({
  courses,
  selected,
  canEdit,
  onToggle,
}: CoursePickerProps) {
  return (
    <ul aria-label="The student's remaining courses">
      {courses.map((course) => {
        const isChecked = selected.has(course.courseId);
        const isSelectable = canEdit && course.canPlace;
        return (
          <li key={course.courseId} className="border-t border-border">
            <label
              className={cn(
                "flex items-start gap-4 px-5 py-4 transition-colors",
                isSelectable && "cursor-pointer hover:bg-muted/60",
                isChecked && "bg-primary/5",
              )}
            >
              <input
                type="checkbox"
                className="mt-1 size-4 shrink-0 accent-primary"
                checked={isChecked}
                disabled={!isSelectable}
                onChange={() => onToggle(course.courseId)}
              />
              <span className="min-w-0 flex-1">
                <span
                  className={cn(
                    "block font-semibold tabular-nums",
                    !course.canPlace && "text-muted-foreground",
                  )}
                >
                  {course.courseCode}
                </span>
                <span className="mt-0.5 block text-sm text-muted-foreground">
                  {course.name}
                </span>
                {!course.canPlace && (
                  <span className="mt-1.5 flex items-start gap-1.5 text-xs text-muted-foreground">
                    <Ban aria-hidden="true" className="mt-px size-3.5" />
                    <span>
                      {problemText(course)}
                      {course.previouslyFailed &&
                        ". Failed before, so an exit exam could cover it."}
                    </span>
                  </span>
                )}
              </span>
              <span className="shrink-0 text-sm text-muted-foreground tabular-nums">
                {course.creditHours} h
              </span>
            </label>
          </li>
        );
      })}
    </ul>
  );
}
