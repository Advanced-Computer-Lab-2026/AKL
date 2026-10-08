import { apiRequest } from "@/lib/api";

export interface RegisteredCourse {
  /** Course ObjectId; identifies the course when opening its details. */
  courseId: string;
  courseCode: string;
  name: string;
  creditHours: number;
}

/** Why the course list is empty. `null` when courses are returned. */
export type EmptyReason = "NO_TERM" | "NO_SCHEDULE" | "NOT_FINALIZED" | "EMPTY";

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

/** One assigned meeting: a lecture, tutorial or lab group. */
export interface SlotDetails {
  groupNumber: number;
  /** "SATURDAY" ... "THURSDAY" */
  day: string;
  /** "HH:mm" */
  startTime: string;
  endTime: string;
  room: string;
}

export interface CourseDetails {
  term: { academicYear: string; season: string };
  course: {
    courseId: string;
    courseCode: string;
    name: string;
    creditHours: number;
  };
  lectures: SlotDetails[];
  tutorials: SlotDetails[];
  labs: SlotDetails[];
}

/** The lecture, tutorial and lab assigned to the logged-in student for one course. */
export function fetchCourseDetails(token: string, courseId: string) {
  return apiRequest<CourseDetails>(
    `/students/me/courses/${encodeURIComponent(courseId)}`,
    { token },
  );
}
