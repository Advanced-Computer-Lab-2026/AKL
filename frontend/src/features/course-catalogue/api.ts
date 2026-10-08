import { apiRequest, apiRequestPage } from "@/lib/api";

import type { CatalogueCourse, CourseInput } from "./types";

/** `query` is a ready-made query string (see `toCourseQuery`); a string keeps it a stable hook argument. */
export function fetchCourses(token: string, query: string) {
  return apiRequestPage<CatalogueCourse>(`/courses?${query}`, { token });
}

export function fetchCourse(token: string, courseId: string) {
  return apiRequest<CatalogueCourse>(`/courses/${courseId}`, { token });
}

export function createCourse(token: string, body: CourseInput) {
  return apiRequest<CatalogueCourse>("/courses", {
    method: "POST",
    body,
    token,
  });
}

export function updateCourse(
  token: string,
  courseId: string,
  body: Partial<CourseInput> & { isAvailable?: boolean },
) {
  return apiRequest<CatalogueCourse>(`/courses/${courseId}`, {
    method: "PATCH",
    body,
    token,
  });
}

/** Soft delete: the course stays in the catalogue as "deleted". */
export function deleteCourse(token: string, courseId: string) {
  return apiRequest<CatalogueCourse>(`/courses/${courseId}`, {
    method: "DELETE",
    token,
  });
}

export function restoreCourse(token: string, courseId: string) {
  return updateCourse(token, courseId, { isAvailable: true });
}
