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

/** Advising students from semester 9 up, who may get a graduation plan (Req 103). */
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
  /** Keys ("SPRING 2026-2027") of the plan terms that offer it. */
  offeredIn: string[];
  prerequisites: {
    courseId: string;
    courseCode: string;
    state: PrerequisiteState;
  }[];
}

export interface GraduationPlan {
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
  /** The term in progress (fixed), then the three planned terms. */
  terms: PlanTerm[];
  /** Every remaining course. */
  courses: PlanCourse[];
  /** The most hours a term may hold (34). */
  maxTermHours: number;
  /** This term's advising schedule is PROCESSED; until then the plan can't be changed. */
  scheduleProcessed: boolean;
  /** It isn't processed because it was reopened (a draft plan was deleted then). */
  scheduleReopened: boolean;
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
  assignments: PlanAssignment[],
  isNew: boolean,
) {
  return apiRequest<{ plan: GraduationPlan }>(
    `/graduation-plans/students/${encodeURIComponent(studentId)}`,
    { token, method: isNew ? "POST" : "PUT", body: { assignments } },
  );
}

/** Saves the draft with these assignments and submits it to the coordinator (Req 107). */
export function submitStudentPlan(
  token: string,
  studentId: string,
  assignments: PlanAssignment[],
) {
  return apiRequest<{ plan: GraduationPlan }>(
    `/graduation-plans/students/${encodeURIComponent(studentId)}/submit`,
    { token, method: "POST", body: { assignments } },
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
}

/** The plan is null until the coordinator accepts one. */
export function fetchMyPlan(token: string) {
  return apiRequest<{ plan: MyAcceptedPlan | null }>("/graduation-plans/mine", {
    token,
  });
}
