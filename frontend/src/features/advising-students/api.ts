import { apiRequestWithMeta } from "@/lib/api";

/** The two views of the list: the advisor's own students, or everyone else. */
export type AdvisingScope = "mine" | "others";

export interface AdvisingStudent {
  id: string;
  /** "64-12345" */
  studentId: string | null;
  fullName: string;
  /** GUC email (@student.guc.edu.eg) */
  email: string;
  isActive: boolean;
  /** True when the logged-in advisor is this student's current advisor. */
  isMine: boolean;
  assignedAdvisor: { id: string; fullName: string } | null;
  /** AdvisingWorkflowStatus for the current term ("NOT_STARTED" when there's no schedule). */
  workflowStatus: string;
  /** Free text until the team defines its values; null when nothing is blocking. */
  blockingStep: string | null;
  /** ISO date of the last status change; null when there's no schedule this term. */
  lastUpdatedAt: string | null;
}

export interface AdvisingStudentsMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  scope: AdvisingScope;
  counts: { mine: number; others: number };
  term: { academicYear: string; season: string } | null;
}

/** "Mine" is decided by the server from the token; no advisor id is sent. */
export function fetchAdvisingStudents(
  token: string,
  { scope, page }: { scope: AdvisingScope; page: number },
) {
  const params = new URLSearchParams({ scope, page: String(page) });
  return apiRequestWithMeta<AdvisingStudent[], AdvisingStudentsMeta>(
    `/advising-students?${params}`,
    { token },
  );
}
