import { DEFAULT_LIST_PAGE_SIZE } from "@/lib/pagination";

import type { CourseFilters } from "./types";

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

/**
 * How many filters (the search included) differ from the defaults: the number
 * shown on the filter button. Showing only available courses is the default,
 * so it doesn't count.
 */
export function countActiveFilters(filters: CourseFilters) {
  return (Object.keys(DEFAULT_FILTERS) as (keyof CourseFilters)[]).filter(
    (key) => filters[key] !== DEFAULT_FILTERS[key],
  ).length;
}

/** The `GET /courses` query string for these filters and page; empty filters are left out. */
export function toCourseQuery(
  filters: CourseFilters,
  page: number,
  pageSize = DEFAULT_LIST_PAGE_SIZE,
) {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(pageSize),
  });
  for (const [key, value] of Object.entries(filters)) {
    if (value.trim() !== "") params.set(key, value.trim());
  }
  return params.toString();
}
