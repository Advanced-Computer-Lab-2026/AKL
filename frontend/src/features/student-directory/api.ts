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
