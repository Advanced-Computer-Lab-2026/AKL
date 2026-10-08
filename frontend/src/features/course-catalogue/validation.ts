import type { Major, Season } from "@/lib/academic-enums";

import { SEMESTERS } from "./labels";
import type {
  CatalogueCourse,
  CourseInput,
  CourseType,
  Faculty,
  PrerequisiteRef,
} from "./types";

/** What the course form holds while it is being edited. Numbers stay text until submit. */
export interface CourseFormValues {
  code: string;
  name: string;
  creditHours: string;
  courseType: CourseType;
  faculty: Faculty;
  majors: Major[];
  recommendedSemester: string;
  offeringSeasons: Season[];
  prerequisites: PrerequisiteRef[];
}

export type CourseFormField = keyof CourseFormValues;
export type CourseFormErrors = Partial<Record<CourseFormField, string>>;

export function toFormValues(course?: CatalogueCourse): CourseFormValues {
  return {
    code: course?.code ?? "",
    name: course?.name ?? "",
    creditHours: course ? String(course.creditHours) : "",
    courseType: course?.courseType ?? "CORE",
    faculty: course?.faculty ?? "MET",
    majors: course?.majors ?? [],
    recommendedSemester: course ? String(course.recommendedSemester) : "1",
    offeringSeasons: course?.offeringSeasons ?? [],
    prerequisites: course?.prerequisites ?? [],
  };
}

/** The request body for already-validated form values. */
export function toCourseInput(values: CourseFormValues): CourseInput {
  return {
    code: values.code.trim(),
    name: values.name.trim(),
    creditHours: Number(values.creditHours),
    courseType: values.courseType,
    faculty: values.faculty,
    majors: values.majors,
    recommendedSemester: Number(values.recommendedSemester),
    offeringSeasons: values.offeringSeasons,
    prerequisites: values.prerequisites.map((prerequisite) => prerequisite.id),
  };
}

/**
 * Client-side checks for instant feedback. Same rules as the server
 * (backend/src/validators/course.validator.js), which stays the authority.
 * Rules that need the catalogue (duplicates, prerequisites) are the server's.
 */
export function validateCourseForm(values: CourseFormValues): CourseFormErrors {
  const errors: CourseFormErrors = {};
  const creditHours = Number(values.creditHours);

  if (!values.code.trim()) errors.code = "Enter the course code.";
  if (!values.name.trim()) errors.name = "Enter the course name.";
  if (values.creditHours.trim() === "" || Number.isNaN(creditHours)) {
    errors.creditHours = "Enter the credit hours.";
  } else if (creditHours < 0) {
    errors.creditHours = "Credit hours can't be negative.";
  }
  if (values.majors.length === 0) errors.majors = "Select at least one major.";
  if (!SEMESTERS.includes(Number(values.recommendedSemester))) {
    errors.recommendedSemester = "Choose a semester from 1 to 10.";
  }
  if (values.offeringSeasons.length === 0) {
    errors.offeringSeasons = "Select at least one offering season.";
  }
  return errors;
}

export function hasErrors(errors: CourseFormErrors) {
  return Object.keys(errors).length > 0;
}
