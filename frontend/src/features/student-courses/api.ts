import { apiRequest } from "@/lib/api";

export interface RegisteredCourse {
  courseCode: string;
  name: string;
  creditHours: number;
}

/** Why the course list is empty. `null` when courses are returned. */
export type EmptyReason =
  | "NO_TERM"
  | "NO_SCHEDULE"
  | "NOT_FINALIZED"
  | "EMPTY";

export interface RegisteredCourses {
  term: { academicYear: string; season: string } | null;
  courses: RegisteredCourse[];
  totalCreditHours: number;
  emptyReason: EmptyReason | null;
}

/** The server derives the student from the token; no student id is sent. */
export function fetchRegisteredCourses(token: string) {
  return apiRequest<RegisteredCourses>("/students/me/courses", { token });
}
