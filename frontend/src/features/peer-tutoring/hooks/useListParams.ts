import * as React from "react";
import { useSearchParams } from "react-router";

import { DEFAULT_LIST_PAGE_SIZE, PAGE_SIZE_OPTIONS } from "@/lib/pagination";

import type { ListQuery } from "../types";

const readPositive = (value: string | null, fallback: number) => {
  const number = Number(value);
  return Number.isInteger(number) && number > 0 ? number : fallback;
};

/**
 * A list's course filter, search and page, kept in the URL so the browser's
 * Back button returns to the same list after opening a tutor or a session.
 */
export function useListParams() {
  const [params, setParams] = useSearchParams();
  const limit = readPositive(params.get("limit"), DEFAULT_LIST_PAGE_SIZE);
  const query: ListQuery = React.useMemo(
    () => ({
      course: params.get("course") ?? "",
      q: params.get("q") ?? "",
      page: readPositive(params.get("page"), 1),
      limit: (PAGE_SIZE_OPTIONS as readonly number[]).includes(limit) ? limit : DEFAULT_LIST_PAGE_SIZE,
    }),
    [params, limit],
  );

  const update = React.useCallback(
    (changes: Partial<ListQuery>) => {
      setParams(
        (current) => {
          const next = new URLSearchParams(current);
          const merged = { ...Object.fromEntries(next), ...changes };
          // Any change but the page itself starts again at page 1.
          if (!("page" in changes)) merged.page = 1;
          for (const [key, value] of Object.entries(merged)) {
            const isDefault =
              value === "" || (key === "page" && Number(value) === 1) ||
              (key === "limit" && Number(value) === DEFAULT_LIST_PAGE_SIZE);
            if (isDefault) next.delete(key);
            else next.set(key, String(value));
          }
          return next;
        },
        { replace: true },
      );
    },
    [setParams],
  );

  const setSearch = React.useCallback((q: string) => update({ q }), [update]);
  return { query, update, setSearch };
}
