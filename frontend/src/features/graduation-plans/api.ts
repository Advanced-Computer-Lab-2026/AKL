import { apiRequest, apiRequestPage, type PageMeta } from "@/lib/api";
import { DEFAULT_LIST_PAGE_SIZE } from "@/lib/pagination";

export interface GraduationCandidate {
  id: string;
  /** "56-50101" */
  studentId: string | null;
  fullName: string;
  /** GUC email (@student.guc.edu.eg) */
  email: string;
  /** Major value ("CS", "DMET"). */
  major: string | null;
  currentSemester: number;
  /** This term's advising schedule is PROCESSED, so a plan can be made. */
  scheduleProcessed: boolean;
  /** Not processed because it was reopened. */
  scheduleReopened: boolean;
  /** The plan this advisor can see for the student (any status, including a previous advisor's draft). */
  plan: {
    id: string;
    status: PlanStatus;
    /** The coordinator's latest decision; REJECTED with status DRAFT means it came back. */
    decision: "ACCEPTED" | "REJECTED" | null;
  } | null;
}

export type PlanStatus = "DRAFT" | "SUBMITTED" | "ACCEPTED";

export interface GraduationCandidatesMeta extends PageMeta {
  totalPages: number;
}

/** The advisor's advising students, each of whom may get a graduation plan (Req 103). */
export function fetchGraduationCandidates(
  token: string,
  {
    search,
    page,
    pageSize = DEFAULT_LIST_PAGE_SIZE,
  }: { search: string; page: number; pageSize?: number },
) {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(pageSize),
  });
  if (search) params.set("q", search);

  return apiRequestPage<GraduationCandidate, GraduationCandidatesMeta>(
    `/graduation-plans/candidates?${params}`,
    { token },
  );
}

export interface PlanTermRef {
  season: "WINTER" | "SPRING" | "SUMMER";
  /** "2026-2027" */
  academicYear: string;
}

/** A course assigned to one of the plan terms. */
export interface PlanAssignment extends PlanTermRef {
  courseId: string;
}

export interface PlanTerm extends PlanTermRef {
  /** The term in progress: shown first, fixed to its processed schedule. */
  isCurrent: boolean;
  /** The semester the student is in during this term (Summer keeps the one before). */
  semester: number;
  /** The standard allowance for that semester; null where none is defined. */
  standardHours: number | null;
  /** Paid or deferred extra hours (term in progress only). */
  extraHours: number;
  allowedHours: number | null;
  /**
   * CURRENT: the term in progress. BASE: a Winter or Spring up to semester 10,
   * always in the plan. SUMMER: added or removed by the advisor. EXTRA: a
   * Winter or Spring after semester 10, added by the advisor.
   */
  kind: "CURRENT" | "BASE" | "SUMMER" | "EXTRA";
  /** The courses of the processed schedule (term in progress only). */
  registered: {
    courseId: string;
    courseCode: string;
    name: string;
    creditHours: number;
  }[];
}

export type PrerequisiteState =
  "PASSED" | "IN_PROGRESS" | "FAILED" | "UNATTENDED" | "NONE";

export interface PlanCourse {
  courseId: string;
  courseCode: string;
  name: string;
  creditHours: number;
  /** The semester the curriculum gives this course in. */
  recommendedSemester: number;
  /** The student failed or didn't attend it before. */
  history: "FAILED" | "UNATTENDED" | null;
  /** Mandatory per Reqs 61/63 (failed or unattended, not removed). */
  isMandatory: boolean;
  /** An approved exit exam covers it: it takes no term and counts as covered (Reqs 103, 109). */
  hasExitExam: boolean;
  /** Keys ("SPRING 2026-2027") of the plan terms that offer it. */
  offeredIn: string[];
  prerequisites: {
    courseId: string;
    courseCode: string;
    state: PrerequisiteState;
  }[];
}

/** Which optional terms a plan uses: the Summers added (by academic year) and the terms added after semester 10. */
export interface PlanStructure {
  summers: string[];
  extraTerms: number;
}

/** What a save or submit sends: the assignments and the plan's optional terms. */
export interface PlanDraft extends PlanStructure {
  assignments: PlanAssignment[];
}

export interface GraduationPlan extends PlanStructure {
  id: string;
  status: PlanStatus;
  assignments: PlanAssignment[];
  submittedAt: string | null;
  /** The advisor who submitted it, once submitted. */
  submittedBy: { id: string; fullName: string; email: string } | null;
  /** The coordinator's latest decision (Req 113). */
  decision: {
    outcome: "ACCEPTED" | "REJECTED";
    note: string;
    decidedAt: string | null;
  } | null;
  updatedAt: string;
}

export interface StudentGraduationPlan {
  student: {
    id: string;
    fullName: string;
    studentId: string | null;
    major: string | null;
    currentSemester: number;
  };
  plan: GraduationPlan | null;
  /**
   * Every term the plan can use, in order: the term in progress (fixed), each
   * Winter, Spring and Summer up to semester 10, then the terms an advisor may add.
   */
  terms: PlanTerm[];
  /** Every remaining course. */
  courses: PlanCourse[];
  /** The most hours a term in the plan's last year may hold (34). */
  maxTermHours: number;
  /** The most hours a Summer may hold (12). */
  summerMaxHours: number;
  /** On probation: no extra hours, so no term goes above its allowance (Req 83). */
  isProbation: boolean;
  /** This term's advising schedule is PROCESSED; until then the plan can't be changed. */
  scheduleProcessed: boolean;
  /** It isn't processed because it was reopened (a draft plan was deleted then). */
  scheduleReopened: boolean;
  /** The student's latest exit-exam request, of any status (Reqs 108, 109). */
  exitExam: ExitExam | null;
}

export type ExitExamStatus = "PENDING" | "APPROVED" | "REJECTED";
export type ExitExamReason = "NOT_OFFERED" | "NO_VALID_PLACEMENT" | "OTHER";

/** An exit-exam request for a student's one remaining failed course. */
export interface ExitExam {
  id: string;
  course: { id: string; courseCode: string | null; name: string | null };
  reason: ExitExamReason;
  explanation: string;
  status: ExitExamStatus;
  /** The coordinator's note on the decision ("" when none). */
  responseNote: string;
  requestedBy: { fullName: string } | null;
  createdAt: string;
  decidedAt: string | null;
}

/** Req 108: where an advising student stands for an exit exam (the Details tab). */
export interface StudentExitExam {
  /** Remaining failed courses, not counting any being retaken this term. */
  failedCourses: {
    courseId: string;
    courseCode: string;
    name: string;
    creditHours: number;
    /** Its exit exam was rejected, so it needs a term and can't be asked for again (Req 109). */
    wasRejected: boolean;
  }[];
  /** The latest request, of any status. */
  request: ExitExam | null;
  /** Every request, newest first. */
  requests: ExitExam[];
  /** The signed-in advisor is the student's advisor, so may request one. */
  isMine: boolean;
  /** The graduation plan is submitted or accepted, so no request can be made now. */
  planLocked: boolean;
}

export function fetchStudentExitExam(token: string, studentId: string) {
  return apiRequest<StudentExitExam>(
    `/exit-exams/students/${encodeURIComponent(studentId)}`,
    { token },
  );
}

/** Req 108: requests an exit exam for the student's one remaining failed course. */
export function requestExitExam(
  token: string,
  studentId: string,
  body: { courseId: string; reason: ExitExamReason; explanation: string },
) {
  return apiRequest<{ request: ExitExam }>(
    `/exit-exams/students/${encodeURIComponent(studentId)}`,
    { token, method: "POST", body },
  );
}

/** A request as the coordinator's list shows it (Req 109). */
export interface ExitExamRow extends Omit<ExitExam, "requestedBy"> {
  student: {
    id: string;
    fullName: string;
    studentId: string | null;
    major: string | null;
    currentSemester: number | null;
  } | null;
  requestedBy: { id: string; fullName: string; email: string } | null;
  decidedBy: { fullName: string } | null;
}

/** Every request for the coordinator; `query` holds q, status, page and limit. */
export const fetchExitExamRequests = (token: string, query: string) =>
  apiRequestPage<ExitExamRow>(`/exit-exams?${query}`, { token });

/** Req 109: approves or rejects a pending request; a note is required to reject. */
export function decideExitExam(
  token: string,
  id: string,
  outcome: "APPROVED" | "REJECTED",
  note: string,
) {
  return apiRequest<{ request: ExitExamRow }>(
    `/exit-exams/${encodeURIComponent(id)}/decision`,
    { token, method: "POST", body: { outcome, note } },
  );
}

/** Req 115: the advising student's own exit-exam requests, newest first. */
export function fetchMyExitExams(token: string) {
  return apiRequest<{ requests: ExitExam[] }>("/exit-exams/mine", { token });
}

/** One student's plan (or null) with the check of every remaining course. */
export function fetchStudentPlan(token: string, studentId: string) {
  return apiRequest<StudentGraduationPlan>(
    `/graduation-plans/students/${encodeURIComponent(studentId)}`,
    { token },
  );
}

/** Creates the draft (Req 103) or, when one exists, replaces its assignments (Reqs 104, 106). */
export function saveStudentPlan(
  token: string,
  studentId: string,
  draft: PlanDraft,
  isNew: boolean,
) {
  return apiRequest<{ plan: GraduationPlan }>(
    `/graduation-plans/students/${encodeURIComponent(studentId)}`,
    { token, method: isNew ? "POST" : "PUT", body: draft },
  );
}

/** Saves the draft with these assignments and submits it to the coordinator (Req 107). */
export function submitStudentPlan(
  token: string,
  studentId: string,
  draft: PlanDraft,
) {
  return apiRequest<{ plan: GraduationPlan }>(
    `/graduation-plans/students/${encodeURIComponent(studentId)}/submit`,
    { token, method: "POST", body: draft },
  );
}

/** Deletes the advisor's own draft plan (Req 105). */
export function deleteStudentPlan(token: string, studentId: string) {
  return apiRequest<null>(
    `/graduation-plans/students/${encodeURIComponent(studentId)}`,
    { token, method: "DELETE" },
  );
}

/** One submission of a plan, a row of the coordinator's list (Reqs 110-112). */
export interface SubmittedPlanRow {
  /** The submission's id. */
  id: string;
  /** The advisor's working plan it was submitted from. */
  planId: string;
  status: "SUBMITTED" | "ACCEPTED" | "REJECTED";
  submittedAt: string | null;
  decidedAt: string | null;
  courseCount: number;
  student: {
    id: string;
    fullName: string;
    email: string;
    studentId: string | null;
    major: string | null;
    currentSemester: number | null;
  } | null;
  /** The advisor who submitted the plan. */
  advisor: { id: string; fullName: string; email: string } | null;
}

/** Every submission for the coordinator; `query` holds q, status, advisor, dates, page and limit. */
export const fetchSubmittedPlans = (token: string, query: string) =>
  apiRequestPage<SubmittedPlanRow>(`/graduation-plans?${query}`, { token });

/** Req 113: one submission as submitted, on the plan terms. A rejected one reads as a draft with a REJECTED decision. */
export function fetchSubmission(token: string, submissionId: string) {
  return apiRequest<StudentGraduationPlan>(
    `/graduation-plans/submissions/${encodeURIComponent(submissionId)}`,
    { token },
  );
}

/** Req 113: accepts or rejects a submission awaiting a decision; a note is required to reject. */
export function decideSubmittedPlan(
  token: string,
  submissionId: string,
  outcome: "ACCEPTED" | "REJECTED",
  note: string,
) {
  return apiRequest<{ plan: GraduationPlan }>(
    `/graduation-plans/submissions/${encodeURIComponent(submissionId)}/decision`,
    { token, method: "POST", body: { outcome, note } },
  );
}

export interface MyPlanTerm extends PlanTermRef {
  /** The term in progress: its courses are the processed schedule. */
  isCurrent?: boolean;
  courses: {
    courseId: string;
    courseCode: string;
    name: string;
    creditHours: number;
  }[];
  hours: number;
}

/** The advising student's own accepted plan (Req 114), term by term. */
export interface MyAcceptedPlan {
  id: string;
  terms: MyPlanTerm[];
  totalCourses: number;
  totalHours: number;
  acceptedAt: string | null;
  /** The failed course an approved exit exam covers; it's in no term. */
  exitExamCourse: { courseId: string; courseCode: string; name: string } | null;
}

/** The plan is null until the coordinator accepts one. */
export function fetchMyPlan(token: string) {
  return apiRequest<{ plan: MyAcceptedPlan | null }>("/graduation-plans/mine", {
    token,
  });
}
