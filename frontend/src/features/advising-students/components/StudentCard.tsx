import { cn } from "@/lib/utils";

import type { AdvisingStudent } from "../api";
import { AssignedAdvisor } from "./AssignedAdvisor";
import { BlockingStep } from "./BlockingStep";
import { LastUpdated } from "./LastUpdated";
import { StudentIdentity } from "./StudentIdentity";
import { WorkflowStatusBadge } from "./WorkflowStatusBadge";

interface StudentCardProps {
  student: AdvisingStudent;
}

/** One student in the narrow (phone) layout. Same information as StudentRow. */
export function StudentCard({ student }: StudentCardProps) {
  return (
    <li
      className={cn(
        "rounded-xl border border-border bg-card p-4",
        student.isMine && "border-l-4 border-l-primary",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <StudentIdentity student={student} />
        <WorkflowStatusBadge status={student.workflowStatus} />
      </div>
      <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
        <dt className="text-muted-foreground">Advisor</dt>
        <dd>
          <AssignedAdvisor student={student} />
        </dd>
        <dt className="text-muted-foreground">Blocking step</dt>
        <dd>
          <BlockingStep step={student.blockingStep} />
        </dd>
        <dt className="text-muted-foreground">Last updated</dt>
        <dd>
          <LastUpdated iso={student.lastUpdatedAt} />
        </dd>
      </dl>
    </li>
  );
}
