import { cn } from "@/lib/utils";

import { formatWorkflowStatus } from "../labels";

/** Statuses where the next move is the student's. */
const WAITING_ON_STUDENT = new Set([
  "READY_FOR_STUDENT_REVIEW",
  "CHANGE_REQUEST_PENDING",
]);

function toneFor(status: string) {
  if (status === "PROCESSED") return "bg-course-1 text-course-1-foreground";
  if (WAITING_ON_STUDENT.has(status)) {
    return "bg-pill-urgent text-pill-urgent-foreground";
  }
  return "bg-pill text-pill-foreground";
}

interface WorkflowStatusBadgeProps {
  status: string;
}

/** The status is always written out; the tint only adds a quick visual cue. */
export function WorkflowStatusBadge({ status }: WorkflowStatusBadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex rounded-full px-2.5 py-0.5 text-sm font-semibold whitespace-nowrap",
        toneFor(status),
      )}
    >
      {formatWorkflowStatus(status)}
    </span>
  );
}
