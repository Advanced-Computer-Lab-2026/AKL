import { apiRequest } from "@/lib/api";

export interface AdvisingStudent {
  id: string;
  fullName: string;
  /** "64-12345" */
  studentId: string | null;
  isActive: boolean;
  /** True when the logged-in advisor is this student's current advisor. */
  isMine: boolean;
  assignedAdvisor: { id: string; fullName: string } | null;
  /** AdvisingWorkflowStatus value for the current term ("NOT_STARTED" when there's no schedule). */
  workflowStatus: string;
  /** Free text until the team defines its values; null when nothing is blocking. */
  blockingStep: string | null;
  /** ISO date of the last status change; null when there's no schedule this term. */
  lastUpdatedAt: string | null;
}

export interface AdvisingStudentsList {
  term: { academicYear: string; season: string } | null;
  /** Sorted by the server: the advisor's own students first, newest update first. */
  students: AdvisingStudent[];
  counts: { mine: number; others: number };
}

/** "Mine" is decided by the server from the token; no advisor id is sent. */
export function fetchAdvisingStudents(token: string) {
  return apiRequest<AdvisingStudentsList>("/advising-students", { token });
}
