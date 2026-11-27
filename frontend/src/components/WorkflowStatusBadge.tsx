import { cn } from "@/lib/utils";

/** Statuses where the schedule is finalized / assigned. */
const DONE_STATUSES = new Set(["PROCESSED", "SCHEDULE_ASSIGNED"]);

/** Statuses where the next move is the student's. */
const WAITING_ON_STUDENT = new Set([
  "READY_FOR_STUDENT_REVIEW",
  "CHANGE_REQUEST_PENDING",
]);

function toneFor(status: string) {
  if (DONE_STATUSES.has(status)) return "bg-course-1 text-course-1-foreground";
  if (WAITING_ON_STUDENT.has(status)) {
    return "bg-pill-urgent text-pill-urgent-foreground";
  }
  return "bg-pill text-pill-foreground";
}

/** "READY_FOR_STUDENT_REVIEW" -> "Ready for student review" */
function formatStatus(status: string) {
  const text = status.replaceAll("_", " ").toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

interface WorkflowStatusBadgeProps {
  status: string;
}

/**
 * A schedule's workflow status, the same on every list. The status is always
 * written out; the tint only adds a quick visual cue (sage = processed, tan =
 * waiting on the student).
 */
export function WorkflowStatusBadge({ status }: WorkflowStatusBadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex rounded-full px-2.5 py-0.5 text-sm font-semibold whitespace-nowrap",
        toneFor(status),
      )}
    >
      {formatStatus(status)}
    </span>
  );
}
