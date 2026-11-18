/** What the list's search box and filter panel hold. "" means "not filtering". */
export interface SlotChangeFilters {
  search: string;
  status: string;
  course: string;
  /** An advisor's id; the Coordinator's filter only. */
  advisor: string;
  /** Submission date range, "YYYY-MM-DD". */
  from: string;
  to: string;
}

export const NO_SLOT_CHANGE_FILTERS: SlotChangeFilters = {
  search: "",
  status: "",
  course: "",
  advisor: "",
  from: "",
  to: "",
};

/**
 * The query string for the list. A chosen day runs from midnight to midnight
 * in the signed-in person's time zone, not the server's.
 */
export function buildSlotChangeQuery(
  filters: SlotChangeFilters,
  page: number,
  pageSize: number,
) {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(pageSize),
  });
  const { search, from, to, ...dropdowns } = filters;
  if (search) params.set("q", search);
  for (const [key, value] of Object.entries(dropdowns)) {
    if (value) params.set(key, value);
  }
  if (from) params.set("from", new Date(`${from}T00:00:00`).toISOString());
  if (to) params.set("to", new Date(`${to}T23:59:59.999`).toISOString());
  return params.toString();
}

/** How many filters (and the search) are set. */
export function countActiveFilters(filters: SlotChangeFilters) {
  return Object.values(filters).filter(Boolean).length;
}
