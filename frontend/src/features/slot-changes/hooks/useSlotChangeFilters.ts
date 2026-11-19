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

  const filters: SlotChangeFilters = React.useMemo(
    () => ({
      search: (params.get("q") ?? "").trim(),
      status: (params.get("status") ?? "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      course: (params.get("course") ?? "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      advisor: (params.get("advisor") ?? "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      from: (params.get("from") ?? "").trim(),
      to: (params.get("to") ?? "").trim(),
    }),
    [params],
  );

  const parsedPage = Number(params.get("page"));
  const page = Number.isInteger(parsedPage) && parsedPage > 1 ? parsedPage : 1;

  const update = React.useCallback(
    (changes: ListChanges, { replace = false } = {}) => {
      setParams(
        (current) => {
          const next = new URLSearchParams();
          for (const key of FILTER_KEYS) {
            const raw =
              key in changes
                ? changes[key]
                : key === "search"
                  ? (current.get("q") ?? "")
                  : ["status", "course", "advisor"].includes(key)
                    ? (current.get(PARAM[key]) ?? "")
                        .split(",")
                        .map((s) => s.trim())
                        .filter(Boolean)
                    : (current.get(PARAM[key]) ?? "");

            if (Array.isArray(raw)) {
              if (raw.length > 0) next.set(PARAM[key], raw.join(","));
            } else if (typeof raw === "string" && raw.trim()) {
              next.set(PARAM[key], raw.trim());
            }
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
