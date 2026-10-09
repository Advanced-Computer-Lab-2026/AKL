import type { Availability, CourseType, Faculty } from "./types";

export const COURSE_TYPES: readonly CourseType[] = ["CORE", "ELECTIVE", "HUMA"];

export const COURSE_TYPE_LABEL: Record<CourseType, string> = {
  CORE: "Core",
  ELECTIVE: "Elective",
  HUMA: "HUMA",
};

export const FACULTIES: readonly Faculty[] = ["MET"];

export const FACULTY_LABEL: Record<Faculty, string> = {
  MET: "MET",
};

export const AVAILABILITIES: readonly Availability[] = [
  "AVAILABLE",
  "DELETED",
  "ALL",
];

export const AVAILABILITY_LABEL: Record<Availability, string> = {
  AVAILABLE: "Available courses",
  DELETED: "Deleted courses",
  ALL: "All courses",
};

/** Semesters 1 to 10, the range the backend accepts. */
export const SEMESTERS: readonly number[] = Array.from(
  { length: 10 },
  (_, index) => index + 1,
);
