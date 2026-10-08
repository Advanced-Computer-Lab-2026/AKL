import { Link } from "react-router";

import type { AdvisingStudent } from "../api";
import { AssignedAdvisor } from "./AssignedAdvisor";
import { BlockingStep } from "./BlockingStep";
import { LastUpdated } from "./LastUpdated";
import { StudentIdentity } from "./StudentIdentity";
import { WorkflowStatusBadge } from "./WorkflowStatusBadge";

interface StudentCardProps {
  student: AdvisingStudent;
  search: string;
  /** When set, the card links to this student's academic history. */
  historyHref?: string;
  /** When set, the card links to this student's schedule. */
  scheduleHref?: string;
}

/** One student in the narrow (phone) layout. Same information as StudentRow. */
export function StudentCard({
  student,
  search,
  historyHref,
  scheduleHref,
}: StudentCardProps) {
  return (
    <li className="border-t border-border px-4 py-4 first:border-t-0">
      <div className="flex items-start justify-between gap-3">
        <StudentIdentity student={student} search={search} />
        <WorkflowStatusBadge status={student.workflowStatus} />
      </div>
      <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
        <dt className="text-muted-foreground">Advisor</dt>
        <dd>
          <AssignedAdvisor student={student} />
        </dd>
        <dt className="text-muted-foreground">Blocking step</dt>
        <dd>
          <BlockingStep step={student.blockingStep} isMine={student.isMine} />
        </dd>
        <dt className="text-muted-foreground">Last updated</dt>
        <dd>
          <LastUpdated iso={student.lastUpdatedAt} />
        </dd>
      </dl>
      {scheduleHref && (
        <Link
          to={scheduleHref}
          className="mt-3 mr-4 inline-block text-sm font-semibold text-primary underline-offset-4 hover:underline"
        >
          Schedule
          <span className="sr-only"> for {student.fullName}</span>
        </Link>
      )}
      {historyHref && (
        <Link
          to={historyHref}
          className="mt-3 inline-block text-sm font-semibold text-primary underline-offset-4 hover:underline"
        >
          Academic history
          <span className="sr-only"> for {student.fullName}</span>
        </Link>
      )}
    </li>
  );
}
