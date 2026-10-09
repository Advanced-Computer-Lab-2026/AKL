import * as React from "react";

import { DEFAULT_LIST_PAGE_SIZE } from "@/lib/pagination";

/**
 * Pages a list that is already fully loaded in the browser. Call `resetPage`
 * whenever the search or a filter changes, so the list goes back to page 1.
 * A page past the end (e.g. after the list shrinks) shows the last page.
 */
export function useClientPagination<T>(
  items: readonly T[],
  initialPageSize = DEFAULT_LIST_PAGE_SIZE,
) {
  const [page, setPage] = React.useState(1);
  const [pageSize, setPageSizeState] = React.useState(initialPageSize);
  const pageCount = Math.max(1, Math.ceil(items.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const setPageSize = (nextPageSize: number) => {
    setPageSizeState(nextPageSize);
    setPage(1);
  };

  return {
    pageItems: items.slice(
      (currentPage - 1) * pageSize,
      currentPage * pageSize,
    ),
    /** What the Pagination component needs. */
    meta: { page: currentPage, limit: pageSize, total: items.length },
    setPage,
    setPageSize,
    resetPage: () => setPage(1),
  };
}
