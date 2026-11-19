export type StudentType = "NORMAL" | "ADVISING";

export type BlockingParty =
  | "STUDENT"
  | "ADVISOR"
  | "COORDINATOR"
  | "FINANCE"
  | "SYSTEM"
  | "NONE";

export type AdvisingLifecycleStage =
  | "draft"
  | "review"
  | "changeRequest"
  | "approval"
  | "settlement"
  | "processing";

export type PendingRequestType =
  | "MANDATORY_REMOVAL"
  | "EXTRA_HOURS"
  | "SLOT_CHANGE"
  | "GROUP_SWAP"
  | "GRADUATION_PLAN"
  | "EXIT_EXAM"
  | "FINANCIAL_REVERSAL";

export interface StudentTypeBreakdown {
  NORMAL: {
    total: number;
    statusBreakdown: Record<string, number>;
    openSwapsCount: number;
    completedSwapsCount: number;
    pendingRequestsCount: number;
  };
  ADVISING: {
    total: number;
    lifecyclePipeline: {
      draft: number;
      review: number;
      changeRequest: number;
      approval: number;
      settlement: number;
      processing: number;
    };
    statusBreakdown: Record<string, number>;
    blockedBy: Record<BlockingParty, number>;
    pendingRequestsCount: number;
  };
}

export interface RequestTypeBreakdownItem {
  type: PendingRequestType;
  count: number;
  blockingParty: BlockingParty;
  oldestCreatedAt: string | null;
}

export interface AdvisorBreakdownItem {
  advisorId: string;
  fullName: string;
  email: string | null;
  isRemoved: boolean;
  totalAssignedStudents: number;
  openSchedulesCount: number;
  processedSchedulesCount: number;
  blockedByAdvisorCount: number;
  pendingRequestsCount: number;
  statusBreakdown: Record<string, number>;
}

export interface PendingStudentRequest {
  type: PendingRequestType;
  id: string;
  status: string;
  createdAt: string;
}

export interface PendingWorkStudentRow {
  studentId: string;
  gucId: string;
  fullName: string;
  email: string;
  studentType: StudentType;
  faculty: string;
  major: string;
  currentSemester: number;
  gpa: number | null;
  academicStanding: string;
  advisor: {
    id: string;
    fullName: string;
    email: string;
    isRemoved: boolean;
  } | null;
  workflowStage: AdvisingLifecycleStage | "normalSwap";
  workflowStatus: string;
  financialStatus: string | null;
  blockingStep: {
    by: BlockingParty;
    text: string;
  };
  pendingRequests: PendingStudentRequest[];
  hasPendingRequests: boolean;
  statusUpdatedAt: string | null;
}

export interface PendingWorkDashboardSummary {
  byStudentType: StudentTypeBreakdown;
  byRequestType: RequestTypeBreakdownItem[];
  byAdvisor: AdvisorBreakdownItem[];
}

export interface PendingWorkDashboardTerm {
  id: string;
  season: string;
  academicYear: string;
  advisingDeadline: string;
}

export interface PendingWorkDashboardData {
  term: PendingWorkDashboardTerm;
  summary: PendingWorkDashboardSummary;
  items: PendingWorkStudentRow[];
}

export interface PendingWorkMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PendingWorkFilters {
  studentType?: StudentType[];
  workflowStatus?: string[];
  blockingBy?: BlockingParty[];
  requestType?: PendingRequestType[];
  advisorId?: string[];
  onlyPendingWork?: boolean;
  q?: string;
  sortBy?: "statusUpdatedAt" | "fullName" | "studentId";
  sortOrder?: "asc" | "desc";
  page?: number;
  limit?: number;
}
