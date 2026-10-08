import type { CourseFilters } from "./types";

export const PAGE_SIZE = 20;

export const DEFAULT_FILTERS: CourseFilters = {
  search: "",
  major: "",
  semester: "",
  courseType: "",
  season: "",
  availability: "AVAILABLE",
};

/** True when any filter differs from the default (so "Clear filters" is useful). */
export function hasActiveFilters(filters: CourseFilters) {
  return (Object.keys(DEFAULT_FILTERS) as (keyof CourseFilters)[]).some(
    (key) => filters[key] !== DEFAULT_FILTERS[key],
  );
}

/** The `GET /courses` query string for these filters and page; empty filters are left out. */
export function toCourseQuery(filters: CourseFilters, page: number) {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(PAGE_SIZE),
  });
  for (const [key, value] of Object.entries(filters)) {
    if (value.trim() !== "") params.set(key, value.trim());
  }
  return params.toString();
}
