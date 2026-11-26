import { cn } from "@/lib/utils";

import { STATUS_LABEL } from "../labels";
import type { CompletedCourse } from "../types";

const TONE: Record<CompletedCourse["status"], string> = {
  PASSED: "bg-passed text-passed-foreground",
  FAILED: "bg-failed-soft text-failed-soft-foreground",
  UNATTENDED: "bg-unattended text-unattended-foreground",
};

/**
 * A course result, coloured the same on every page: Passed in sage, Failed in
 * pastel red, Unattended (dropped for attendance) in orange.
 */
export function CourseStatusPill({
  status,
}: {
  status: CompletedCourse["status"];
}) {
  return (
    <span
      className={cn(
        "inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap",
        TONE[status],
      )}
    >
      {STATUS_LABEL[status]}
    </span>
  );
}
