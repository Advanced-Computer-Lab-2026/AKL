import { apiRequest } from "@/lib/api";

export interface DirectoryStudentProfile {
  studentId: string;
  studentType: "NORMAL" | "ADVISING";
  major: string;
  currentSemester: number;
  academicStanding: "PROBATION" | "GOOD_ACADEMIC_STANDING";
  workflowStatus: string;
  blockingStep: string | null;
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
