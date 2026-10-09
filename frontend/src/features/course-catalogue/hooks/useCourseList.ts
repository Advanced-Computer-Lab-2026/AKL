import * as React from "react";

import { useApiResource } from "@/hooks/useApiResource";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { DEFAULT_LIST_PAGE_SIZE } from "@/lib/pagination";

import { fetchCourses } from "../api";
import { DEFAULT_FILTERS, toCourseQuery } from "../filters";
import type { CourseFilters } from "../types";

/**
 * The catalogue list: its filters, current page and the loaded page of
 * courses. Changing a filter goes back to page 1; the search text is sent
 * once typing pauses.
 */
export function useCourseList(pageSize = DEFAULT_LIST_PAGE_SIZE) {
  const [filters, setFilters] = React.useState<CourseFilters>(DEFAULT_FILTERS);
  const [page, setPage] = React.useState(1);
  const debouncedSearch = useDebouncedValue(filters.search);

  const query = toCourseQuery(
    { ...filters, search: debouncedSearch },
    page,
    pageSize,
  );
  const { state, reload } = useApiResource(fetchCourses, query);

  const changeFilters = (changes: Partial<CourseFilters>) => {
    setFilters((current) => ({ ...current, ...changes }));
    setPage(1);
  };

  const clearFilters = () => {
    setFilters(DEFAULT_FILTERS);
    setPage(1);
  };

  return { filters, changeFilters, clearFilters, page, setPage, state, reload };
}
