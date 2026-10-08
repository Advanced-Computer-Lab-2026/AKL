import type { AdvisingStudent } from "../api";
import { AssignedAdvisor } from "./AssignedAdvisor";
import { BlockingStep } from "./BlockingStep";
import { LastUpdated } from "./LastUpdated";
import { StudentIdentity } from "./StudentIdentity";
import { WorkflowStatusBadge } from "./WorkflowStatusBadge";

interface StudentRowProps {
  student: AdvisingStudent;
  search: string;
}

/**
 * One student in the wide (table) layout. Kept as its own component so
 * opening a student (Req 39) can be added here later.
 */
export function StudentRow({ student, search }: StudentRowProps) {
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
    </tr>
  );
}
