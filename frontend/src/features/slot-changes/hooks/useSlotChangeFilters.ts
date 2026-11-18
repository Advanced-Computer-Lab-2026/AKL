import * as React from "react";
import { useSearchParams } from "react-router";

import { NO_SLOT_CHANGE_FILTERS, type SlotChangeFilters } from "../filters";

/** Where each filter lives in the URL, so refresh and the back button keep them. */
const PARAM: Record<keyof SlotChangeFilters, string> = {
  search: "q",
  status: "status",
  course: "course",
  advisor: "advisor",
  from: "from",
  to: "to",
};

const FILTER_KEYS = Object.keys(PARAM) as Array<keyof SlotChangeFilters>;

interface ListChanges extends Partial<SlotChangeFilters> {
  page?: number;
}

/**
 * The list's search, filters and page, kept in the URL (?status=PENDING&q=ali&page=2),
 * so coming back from a request lands on the same list. Any change to the
 * search or a filter goes back to page 1.
 */
export function useSlotChangeFilters() {
  const [params, setParams] = useSearchParams();

  const filters: SlotChangeFilters = { ...NO_SLOT_CHANGE_FILTERS };
  for (const key of FILTER_KEYS)
    filters[key] = (params.get(PARAM[key]) ?? "").trim();
  const parsedPage = Number(params.get("page"));
  const page = Number.isInteger(parsedPage) && parsedPage > 1 ? parsedPage : 1;

  const update = React.useCallback(
    (changes: ListChanges, { replace = false } = {}) => {
      setParams(
        (current) => {
          const next = new URLSearchParams();
          for (const key of FILTER_KEYS) {
            const value =
              (key in changes ? changes[key] : current.get(PARAM[key])) ?? "";
            if (value.trim()) next.set(PARAM[key], value.trim());
          }
          if (changes.page && changes.page > 1) {
            next.set("page", String(changes.page));
          }
          return next;
        },
        { replace },
      );
    },
    [setParams],
  );

  const clear = React.useCallback(
    () => setParams(new URLSearchParams()),
    [setParams],
  );

  return { filters, page, update, clear };
}
