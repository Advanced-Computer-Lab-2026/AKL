import { Link } from "react-router";

import type { AdvisingStudent } from "../api";
import { AssignedAdvisor } from "./AssignedAdvisor";
import { BlockingStep } from "./BlockingStep";
import { LastUpdated } from "./LastUpdated";
import { StudentIdentity } from "./StudentIdentity";
import { WorkflowStatusBadge } from "./WorkflowStatusBadge";

interface StudentRowProps {
  student: AdvisingStudent;
  search: string;
  /** When set, the row links to this student's academic history. */
  historyHref?: string;
  /** When set, the row links to this student's schedule. */
  scheduleHref?: string;
}

/**
 * One student in the wide (table) layout. Kept as its own component so
 * opening a student (Req 39) can be added here later.
 */
export function StudentRow({
  student,
  search,
  historyHref,
  scheduleHref,
}: StudentRowProps) {
  return (
    <tr className="border-t border-border align-top">
      <td className="px-5 py-3.5">
        <StudentIdentity student={student} search={search} />
      </td>
      <td className="px-4 py-3.5">
        <AssignedAdvisor student={student} />
      </td>
      <td className="px-4 py-3.5">
        <WorkflowStatusBadge status={student.workflowStatus} />
      </td>
      <td className="max-w-56 px-4 py-3.5 text-sm">
        <BlockingStep step={student.blockingStep} isMine={student.isMine} />
      </td>
      <td className="px-5 py-3.5 text-right text-sm">
        <LastUpdated iso={student.lastUpdatedAt} />
      </td>
      {scheduleHref && (
        <td className="px-5 py-3.5 text-right text-sm whitespace-nowrap">
          <Link
            to={scheduleHref}
            className="font-semibold text-primary underline-offset-4 hover:underline"
          >
            Schedule
            <span className="sr-only"> for {student.fullName}</span>
          </Link>
        </td>
      )}
      {historyHref && (
        <td className="px-5 py-3.5 text-right text-sm whitespace-nowrap">
          <Link
            to={historyHref}
            className="font-semibold text-primary underline-offset-4 hover:underline"
          >
            Academic history
            <span className="sr-only"> for {student.fullName}</span>
          </Link>
        </td>
      )}
    </tr>
  );
}
