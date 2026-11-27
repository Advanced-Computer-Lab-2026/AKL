export type Role = "STUDENT" | "ADVISOR" | "COORDINATOR" | "ADMINISTRATOR";

export interface AssignedAdvisor {
  fullName: string;
  email: string;
}

export interface StudentProfile {
  studentId: string;
  studentType: "NORMAL" | "ADVISING";
  faculty: string;
  major: string;
  currentSemester: number;
  studyGroup: string;
  gpa: number | null;
  academicStanding: "PROBATION" | "GOOD_ACADEMIC_STANDING";
  scheduleStatus: string;
  /** ADVISING students only */
  advisingReason?: string;
  /** ADVISING students only; null until an advisor is assigned */
  assignedAdvisor?: AssignedAdvisor | null;
  /** ADVISING students only: consecutive semesters spent on probation (Req 118) */
  consecutiveProbationSemesters?: number;
  /** Consecutive days the student has successfully logged into the website */
  loginStreak?: number;
}

export interface AuthUser {
  id: string;
  fullName: string;
  email: string;
  role: Role;
  isActive: boolean;
  studentProfile?: StudentProfile;
}

export const ROLES: readonly Role[] = [
  "STUDENT",
  "ADVISOR",
  "COORDINATOR",
  "ADMINISTRATOR",
];

export const ROLE_HOME: Record<Role, string> = {
  STUDENT: "/student",
  ADVISOR: "/advisor",
  COORDINATOR: "/coordinator",
  ADMINISTRATOR: "/admin",
};

export const ROLE_LABEL: Record<Role, string> = {
  STUDENT: "Student",
  ADVISOR: "Advisor",
  COORDINATOR: "Coordinator",
  ADMINISTRATOR: "Administrator",
};

export function isRole(value: unknown): value is Role {
  return ROLES.includes(value as Role);
}
