import { apiRequest, apiRequestPage, type PageMeta } from "@/lib/api";
import { DEFAULT_LIST_PAGE_SIZE } from "@/lib/pagination";

/** Whether a student's remaining courses fit the next term (the server decides). */
export type Readiness = "READY" | "EXIT_EXAM_POSSIBLE" | "NOT_READY";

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
  readiness: {
    status: Readiness;
    /** The term the plan is for: the one after the term in progress. */
    targetTerm: { season: string; academicYear: string };
    /** The student's standard hour allowance for a term; null where none is defined. */
    allowedHours: number | null;
    /** Hours of the remaining courses that can be placed in the next term. */
    placeableHours: number;
    overBy: number;
    /** Remaining courses that cannot be placed (not offered that season, or prerequisites missing). */
    blockedCount: number;
  };
  /** The plan this advisor can see for the student (their own draft, or a submitted one). */
  plan: { id: string; status: "DRAFT" | "SUBMITTED" | "ACCEPTED" } | null;
}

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

export interface PlanCourse {
  courseId: string;
  courseCode: string;
  name: string;
  creditHours: number;
  prerequisites: string[];
  /** The student failed this course before, so an exit exam could cover it. */
  previouslyFailed: boolean;
  /** False when it can't go in the next term (see `problems`). */
  canPlace: boolean;
  problems: (
    | { type: "NOT_OFFERED_IN_SEASON"; season: string }
    | { type: "UNMET_PREREQUISITES"; courseCodes: string[] }
  )[];
}

export interface StudentPlanReadiness {
  status: Readiness;
  targetTerm: { season: string; academicYear: string };
  allowedHours: number | null;
  placeableHours: number;
  overBy: number;
  blockedCount: number;
  /** Every remaining course, with whether it can be placed. */
  courses: PlanCourse[];
}

export interface GraduationPlan {
  id: string;
  status: "DRAFT" | "SUBMITTED" | "ACCEPTED";
  courseIds: string[];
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
  readiness: StudentPlanReadiness;
}

/** One student's plan (or null) with the check of every remaining course. */
export function fetchStudentPlan(token: string, studentId: string) {
  return apiRequest<StudentGraduationPlan>(
    `/graduation-plans/students/${encodeURIComponent(studentId)}`,
    { token },
  );
}

/** Creates the draft (Req 103) or, when one exists, replaces its courses (Req 104/106). */
export function saveStudentPlan(
  token: string,
  studentId: string,
  courseIds: string[],
  isNew: boolean,
) {
  return apiRequest<{ plan: GraduationPlan }>(
    `/graduation-plans/students/${encodeURIComponent(studentId)}`,
    { token, method: isNew ? "POST" : "PUT", body: { courseIds } },
  );
}

/** Deletes the advisor's own draft plan (Req 105). */
export function deleteStudentPlan(token: string, studentId: string) {
  return apiRequest<null>(
    `/graduation-plans/students/${encodeURIComponent(studentId)}`,
    { token, method: "DELETE" },
  );
}
