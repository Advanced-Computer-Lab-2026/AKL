import { apiRequest, apiRequestPage, type PageMeta } from "@/lib/api";
import { DEFAULT_LIST_PAGE_SIZE } from "@/lib/pagination";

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
  /** Major value ("CS", "DMET"). */
  major: string | null;
  /** AdvisingReason value ("FAILED_COURSES", ...). */
  advisingReason: string | null;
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
  /** Request types the student has pending. Empty until requests exist. */
  pendingRequestTypes: string[];
  /** ISO date of the last status change; null when there's no schedule this term. */
  lastUpdatedAt: string | null;
}

/** The dropdown filters (and search) the advisor can combine. Empty array means "not filtering". */
export interface AdvisingFilterValues {
  /** "me", "unassigned" or an advisor id. */
  advisor: string[];
  major: string[];
  advisingReason: string[];
  scheduleStatus: string[];
  pendingRequestType: string[];
  search: string;
}

export const NO_FILTERS: AdvisingFilterValues = {
  advisor: [],
  major: [],
  advisingReason: [],
  scheduleStatus: [],
  pendingRequestType: [],
  search: "",
};

/** Everything the filter dropdowns offer, read from the database and enums by the server. */
export interface AdvisingFilterOptions {
  advisors: Array<{
    id: string;
    fullName: string;
    isMe: boolean;
    /** Removed from the advising system; their students can still be filtered. */
    isRemoved: boolean;
  }>;
  majors: string[];
  advisingReasons: string[];
  scheduleStatuses: string[];
  pendingRequestTypes: string[];
}

export interface AdvisingStudentsMeta extends PageMeta {
  totalPages: number;
  /** How many filters (and the search) the server applied. */
  activeFilterCount: number;
  /** All advising students, and how many are the logged-in advisor's, whatever the filters. */
  counts: { all: number; mine: number };
  options: AdvisingFilterOptions;
  term: { academicYear: string; season: string } | null;
}

/** "Mine" is decided by the server from the token; no advisor id is sent for it. */
export function fetchAdvisingStudents(
  token: string,
  {
    filters,
    page,
    pageSize = DEFAULT_LIST_PAGE_SIZE,
  }: { filters: AdvisingFilterValues; page: number; pageSize?: number },
) {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(pageSize),
  });
  const { search, ...dropdowns } = filters;
  for (const [key, value] of Object.entries(dropdowns) as [
    string,
    string | string[],
  ][]) {
    if (Array.isArray(value) && value.length > 0) {
      params.set(key, value.join(","));
    } else if (typeof value === "string" && value.trim()) {
      params.set(key, value.trim());
    }
  }
  if (search) params.set("q", search);

  return apiRequestPage<AdvisingStudent, AdvisingStudentsMeta>(
    `/advising-students?${params}`,
    { token },
  );
}

/** One advising student's details, for any advisor (Req 39). */
export interface AdvisingStudentDetails {
  id: string;
  /** "64-12345" */
  studentId: string | null;
  fullName: string;
  email: string;
  isActive: boolean;
  major: string | null;
  currentSemester: number | null;
  gpa: number | null;
  completedCreditHours: number;
  /** AcademicStanding value ("PROBATION", "GOOD_ACADEMIC_STANDING"). */
  academicStanding: string | null;
  /** AdvisingReason value ("FAILED_COURSES", ...). */
  advisingReason: string | null;
  /** Count of consecutive semesters spent on academic probation (Req 118). */
  consecutiveProbationSemesters?: number;
  /** True when the logged-in advisor is this student's current advisor. */
  isMine: boolean;
  assignedAdvisor: { id: string; fullName: string; email: string | null } | null;
  /** AdvisingWorkflowStatus for the current term ("NOT_STARTED" when there's no schedule). */
  workflowStatus: string;
  blockingStep: BlockingStep | null;
  /** ISO date of the last status change; null when there's no schedule this term. */
  lastUpdatedAt: string | null;
  term: { academicYear: string; season: string } | null;
}

export function fetchAdvisingStudent(token: string, studentId: string) {
  return apiRequest<AdvisingStudentDetails>(
    `/advising-students/${encodeURIComponent(studentId)}`,
    { token },
  );
}
