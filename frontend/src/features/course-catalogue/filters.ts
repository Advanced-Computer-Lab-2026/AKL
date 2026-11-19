import { DEFAULT_LIST_PAGE_SIZE } from "@/lib/pagination";

import type { CourseFilters } from "./types";

export const DEFAULT_FILTERS: CourseFilters = {
  search: "",
  major: [],
  semester: [],
  courseType: [],
  season: [],
  availability: "AVAILABLE",
};

/** True when any filter differs from the default (so "Clear filters" is useful). */
export function hasActiveFilters(filters: CourseFilters) {
  return (
    Boolean(filters.search.trim()) ||
    filters.major.length > 0 ||
    filters.semester.length > 0 ||
    filters.courseType.length > 0 ||
    filters.season.length > 0 ||
    filters.availability !== DEFAULT_FILTERS.availability
  );
}

/**
 * How many filters (the search included) differ from the defaults: the number
 * shown on the filter button. Showing only available courses is the default,
 * so it doesn't count.
 */
export function countActiveFilters(filters: CourseFilters) {
  let count = 0;
  if (filters.search.trim()) count += 1;
  count += filters.major.length;
  count += filters.semester.length;
  count += filters.courseType.length;
  count += filters.season.length;
  if (filters.availability !== DEFAULT_FILTERS.availability) count += 1;
  return count;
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
  if (filters.search.trim()) params.set("search", filters.search.trim());
  if (filters.major.length > 0) params.set("major", filters.major.join(","));
  if (filters.semester.length > 0) params.set("semester", filters.semester.join(","));
  if (filters.courseType.length > 0) params.set("courseType", filters.courseType.join(","));
  if (filters.season.length > 0) params.set("season", filters.season.join(","));
  if (filters.availability) params.set("availability", filters.availability);
  return params.toString();
}
