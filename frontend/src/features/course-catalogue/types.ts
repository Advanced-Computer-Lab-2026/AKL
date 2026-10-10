import type { Major, Season } from "@/lib/academic-enums";

export type CourseType = "CORE" | "ELECTIVE" | "HUMA";
export type Faculty = "MET";
export type Availability = "AVAILABLE" | "DELETED" | "ALL";

/** A prerequisite as the API returns it, resolved from its id. */
export interface PrerequisiteRef {
  id: string;
  code: string;
  name: string;
}

export interface CatalogueCourse {
  id: string;
  code: string;
  name: string;
  lectures: number[];
  tutorials: number[];
  labs: number[];
  totalCreditHours: number;
  /** Compatibility alias returned by the backend. */
  creditHours: number;
  courseType: CourseType;
  faculty: Faculty;
  majors: Major[];
  recommendedSemester: number;
  offeringSeasons: Season[];
  prerequisites: PrerequisiteRef[];
  /** False once the course is deleted (soft delete). */
  isAvailable: boolean;
}

/** The body for creating or updating a course. Prerequisites are ids. */
export interface CourseInput {
  code: string;
  name: string;
  lectures: number[];
  tutorials: number[];
  labs: number[];
  courseType: CourseType;
  faculty: Faculty;
  majors: Major[];
  recommendedSemester: number;
  offeringSeasons: Season[];
  prerequisites: string[];
}

/** The catalogue's search box and filter dropdowns. "" means "any". */
export interface CourseFilters {
  search: string;
  major: Major | "";
  semester: string;
  courseType: CourseType | "";
  season: Season | "";
  availability: Availability;
}
