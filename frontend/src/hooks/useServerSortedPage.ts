import * as React from "react";

import { useApiResource } from "@/hooks/useApiResource";
import { DEFAULT_LIST_PAGE_SIZE } from "@/lib/pagination";
import type { Page } from "@/lib/api";

export interface ListSort<K extends string> {
  key: K;
  isDesc: boolean;
}

/**
 * A list sorted and paged by the server, so a sort covers every page, not just
 * the one on screen. Sorting or resizing goes back to page 1. `load` must be
 * module-level; it receives the "sortBy=…&page=…" query string.
 */
export function useServerSortedPage<T, K extends string>(
  load: (token: string, query: string) => Promise<Page<T>>,
  defaultSort: ListSort<K>,
) {
  const [sort, setSortState] = React.useState(defaultSort);
  const [page, setPage] = React.useState(1);
  const [pageSize, setPageSizeState] = React.useState(DEFAULT_LIST_PAGE_SIZE);
  const query = new URLSearchParams({
    sortBy: sort.key,
    sortOrder: sort.isDesc ? "desc" : "asc",
    page: String(page),
    limit: String(pageSize),
  }).toString();
  const { state, reload } = useApiResource(load, query);

  return {
    state,
    reload,
    sort,
    setSort: (next: ListSort<K>) => {
      setSortState(next);
      setPage(1);
    },
    setPage,
    setPageSize: (size: number) => {
      setPageSizeState(size);
      setPage(1);
    },
  };
}
