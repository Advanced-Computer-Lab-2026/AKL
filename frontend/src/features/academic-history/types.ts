/** Shapes returned by GET /api/students/{me|:id}/academic-history. */

export type Season = "WINTER" | "SPRING" | "SUMMER";

export type Grade =
  | "Ap"
  | "A"
  | "Am"
  | "Bp"
  | "B"
  | "Bm"
  | "Cp"
  | "C"
  | "Cm"
  | "Dp"
  | "D"
  | "Dm"
  | "F";

export type ExamSitting = "REGULAR" | "FIRST_MAKEUP" | "SECOND_MAKEUP";

export interface AcademicTerm {
  /** e.g. "2025-2026" */
  academicYear: string;
  season: Season;
}

export interface CourseSummary {
  courseId: string;
  courseCode: string;
  name: string;
}

export interface CompletedCourse extends CourseSummary {
  creditHours: number;
  term: AcademicTerm | null;
  status: "PASSED" | "FAILED" | "UNATTENDED";
  /** Latest exam result; null when none was recorded */
  result: { grade: Grade; gradePoints: number; sitting: ExamSitting } | null;
}

export interface CurrentCourse extends CourseSummary {
  creditHours: number;
  term: AcademicTerm | null;
}

export interface RemainingCourse extends CourseSummary {
  creditHours: number;
  courseType: "CORE" | "ELECTIVE" | "HUMA";
  recommendedSemester: number;
  offeringSeasons: Season[];
  prerequisites: CourseSummary[];
}

export interface AcademicHistoryStudent {
  /** Database id, used in staff URLs */
  id: string;
  fullName: string;
  email: string;
  /** GUC student ID, e.g. "55-4321" */
  studentId: string;
  major: string;
  currentSemester: number;
  gpa: number | null;
  completedCreditHours: number;
  advisor: { id: string; fullName: string; email: string } | null;
}

export interface AcademicHistory {
  student: AcademicHistoryStudent;
  completedCourses: CompletedCourse[];
  currentCourses: CurrentCourse[];
  remainingCourses: RemainingCourse[];
}
