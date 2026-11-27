import { apiRequest } from "@/lib/api";

export interface DirectoryStudentProfile {
  studentId: string;
  studentType: "NORMAL" | "ADVISING";
  faculty: string;
  major: string;
  currentSemester: number;
  studyGroup: string;
  gpa: number | null;
  academicStanding: "PROBATION" | "GOOD_ACADEMIC_STANDING";
  advisingReason: string | null;
  consecutiveProbationSemesters?: number;
  workflowStatus: string;
  /** Who the workflow is waiting on, and a sentence describing why. */
  blockingStep: {
    by: "STUDENT" | "ADVISOR" | "COORDINATOR";
    text: string;
  } | null;
  lastUpdatedAt: string | null;
  assignedAdvisor: {
    id: string;
    fullName: string;
    email: string;
  } | null;
}

export interface DirectoryStudent {
  id: string;
  fullName: string;
  email: string;
  isActive: boolean;
  studentProfile: DirectoryStudentProfile;
}

export async function fetchDirectoryStudents(token: string) {
  const students: DirectoryStudent[] = [];
  let page = 1;

  while (true) {
    const pageStudents = await apiRequest<DirectoryStudent[]>(
      `/students?limit=100&page=${page}`,
      { token },
    );
    students.push(...pageStudents);
    if (pageStudents.length < 100) return students;
    page += 1;
  }
}

/** An advisor offered by the "assigned advisor" filter. */
export interface AdvisorOption {
  id: string;
  fullName: string;
  /** Removed from the advising system; their students can still be filtered. */
  isRemoved: boolean;
}

/** Every advisor, read from the database (not only those who have students). */
export function fetchAdvisorOptions(token: string) {
  return apiRequest<AdvisorOption[]>("/students/advisor-options", { token });
}

export function fetchDirectoryStudent(token: string, studentId: string) {
  return apiRequest<DirectoryStudent>(
    `/students/${encodeURIComponent(studentId)}`,
    { token },
  );
}

export function setDirectoryStudentAccountStatus(
  token: string,
  studentId: string,
  isActive: boolean,
) {
  return apiRequest<{ isActive: boolean }>(
    `/students/${encodeURIComponent(studentId)}/account-status`,
    { method: "PATCH", body: { isActive }, token },
  );
}

export interface ProbationWarningRunResult {
  termId: string;
  evaluatedCount: number;
  warningsSentCount: number;
  warnedStudents: Array<{
    id: string;
    studentId: string;
    email: string;
    consecutiveProbationSemesters: number;
  }>;
}

export function sendStudentProbationWarningEmail(
  token: string,
  studentId: string,
) {
  return apiRequest<ProbationWarningRunResult>(
    "/students/probation-warnings/run",
    {
      method: "POST",
      body: { studentId, force: true },
      token,
    },
  );
}
