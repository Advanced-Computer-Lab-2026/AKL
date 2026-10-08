import type { AdvisingStudent } from "../api";

interface AssignedAdvisorProps {
  student: Pick<AdvisingStudent, "isMine" | "assignedAdvisor">;
}

/** "You" for the logged-in advisor's own students, otherwise the advisor's name or "Not assigned". */
export function AssignedAdvisor({ student }: AssignedAdvisorProps) {
  if (student.isMine) return <span className="font-semibold">You</span>;
  if (!student.assignedAdvisor) {
    return <span className="text-muted-foreground">Not assigned</span>;
  }
  return <span>{student.assignedAdvisor.fullName}</span>;
}
