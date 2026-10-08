import { cn } from "@/lib/utils";

import type { AdvisingStudent } from "../api";
import { AssignedAdvisor } from "./AssignedAdvisor";
import { BlockingStep } from "./BlockingStep";
import { LastUpdated } from "./LastUpdated";
import { StudentIdentity } from "./StudentIdentity";
import { WorkflowStatusBadge } from "./WorkflowStatusBadge";

interface StudentRowProps {
  student: AdvisingStudent;
}

/**
 * One student in the wide (table) layout. The logged-in advisor's own students
 * get an accent bar on the left. Kept as its own component so opening a
 * student (Req 39) can be added here later.
 */
export function StudentRow({ student }: StudentRowProps) {
  return (
    <tr className="border-t border-border align-top">
      <td
        className={cn(
          "border-l-4 py-3 pr-4 pl-4",
          student.isMine ? "border-l-primary" : "border-l-transparent",
        )}
      >
        <StudentIdentity student={student} />
      </td>
      <td className="px-4 py-3">
        <AssignedAdvisor student={student} />
      </td>
      <td className="px-4 py-3">
        <WorkflowStatusBadge status={student.workflowStatus} />
      </td>
      <td className="px-4 py-3">
        <BlockingStep step={student.blockingStep} />
      </td>
      <td className="px-4 py-3 text-right">
        <LastUpdated iso={student.lastUpdatedAt} />
      </td>
    </tr>
  );
}
