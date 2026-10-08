import { apiRequestWithMeta } from "@/lib/api";

/** The two views of the list: the advisor's own students, or everyone else. */
export type AdvisingScope = "mine" | "others";

/** Who a schedule is waiting on, and what for. */
export interface BlockingStep {
  by: "STUDENT" | "ADVISOR" | "COORDINATOR";
  text: string;
}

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
  /**
   * What the schedule is waiting for, derived on the server from workflowStatus
   * (never stored). null when nothing is blocking (e.g. PROCESSED).
   */
  blockingStep: BlockingStep | null;
  /** ISO date of the last status change; null when there's no schedule this term. */
  lastUpdatedAt: string | null;
}

export interface AdvisingStudentsMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  scope: AdvisingScope;
  /** The search text the server applied ("" when not searching). */
  search: string;
  /** Students in each view; while searching, the MATCHES in each view. */
  counts: { mine: number; others: number };
  term: { academicYear: string; season: string } | null;
}

/** "Mine" is decided by the server from the token; no advisor id is sent. */
export function fetchAdvisingStudents(
  token: string,
  {
    scope,
    page,
    search,
  }: { scope: AdvisingScope; page: number; search: string },
) {
  const params = new URLSearchParams({ scope, page: String(page) });
  if (search) params.set("q", search);
  return apiRequestWithMeta<AdvisingStudent[], AdvisingStudentsMeta>(
    `/advising-students?${params}`,
    { token },
  );
}
