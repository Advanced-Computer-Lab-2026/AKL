import * as React from "react";

import { useAssistantFilterListener } from "@/features/assistant";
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

  useAssistantFilterListener("/admin/courses", (detail) => {
    if (detail.clear) {
      clearFilters();
      return;
    }
    const nextChanges: Partial<CourseFilters> = {};
    if (typeof detail.search === "string") {
      nextChanges.search = detail.search;
    }
    if (detail.filters) {
      const f = detail.filters;
      const toArr = (v: unknown) =>
        Array.isArray(v)
          ? v.map(String)
          : typeof v === "string" && v.trim()
            ? v.split(",").map((s) => s.trim())
            : undefined;
      if (typeof f.search === "string") nextChanges.search = f.search;
      if (toArr(f.major)) nextChanges.major = toArr(f.major) as CourseFilters["major"];
      if (toArr(f.semester)) nextChanges.semester = toArr(f.semester) as CourseFilters["semester"];
      if (toArr(f.courseType)) nextChanges.courseType = toArr(f.courseType) as CourseFilters["courseType"];
      if (toArr(f.season)) nextChanges.season = toArr(f.season) as CourseFilters["season"];
      if (typeof f.availability === "string") {
        nextChanges.availability = f.availability as CourseFilters["availability"];
      }
    }
    changeFilters(nextChanges);
  });

  return { filters, changeFilters, clearFilters, page, setPage, state, reload };
}
