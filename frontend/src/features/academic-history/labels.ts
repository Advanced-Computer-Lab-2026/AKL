import { formatTerm as formatTermName } from "@/lib/terms";
import type {
  AcademicTerm,
  CompletedCourse,
  ExamSitting,
  Grade,
  Season,
} from "./types";

export const GRADE_LABEL: Record<Grade, string> = {
  Ap: "A+",
  A: "A",
  Am: "A−",
  Bp: "B+",
  B: "B",
  Bm: "B−",
  Cp: "C+",
  C: "C",
  Cm: "C−",
  Dp: "D+",
  D: "D",
  Dm: "D−",
  F: "F",
};

export const SEASON_LABEL: Record<Season, string> = {
  WINTER: "Winter",
  SPRING: "Spring",
  SUMMER: "Summer",
};

export const SITTING_LABEL: Record<ExamSitting, string> = {
  REGULAR: "Regular exams",
  FIRST_MAKEUP: "First makeup",
  SECOND_MAKEUP: "Second makeup",
};

/** "2025-2026" -> "2025-2026" */
export function formatAcademicYear(academicYear: string) {
  return academicYear.replace("-", "-");
}

export const STATUS_LABEL: Record<CompletedCourse["status"], string> = {
  PASSED: "Passed",
  FAILED: "Failed",
  UNATTENDED: "Unattended",
};

const MAJOR_LABEL: Record<string, string> = {
  CS: "Computer Science (CS)",
  DMET: "Digital Media Engineering and Technology (DMET)",
};

/** "2025-2026" + WINTER -> "Winter 2025-2026" */
export function formatTerm(term: AcademicTerm | null) {
  if (!term) return "Not recorded";
  return formatTermName(term);
}

export function formatMajor(major: string) {
  return MAJOR_LABEL[major] ?? major;
}

export function formatGpa(gpa: number | null) {
  return gpa === null ? "Not available" : gpa.toFixed(2);
}

export function sumCreditHours(courses: readonly { creditHours: number }[]) {
  return courses.reduce((total, course) => total + course.creditHours, 0);
}
