/** What the list's search box and filter panel hold. Empty array means "not filtering". */
export interface SlotChangeFilters {
  search: string;
  status: string[];
  course: string[];
  /** An advisor's id; the Coordinator's filter only. */
  advisor: string[];
  /** Submission date range, "YYYY-MM-DD". */
  from: string;
  to: string;
}

export const NO_SLOT_CHANGE_FILTERS: SlotChangeFilters = {
  search: "",
  status: [],
  course: [],
  advisor: [],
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
  const { search, from, to, status, course, advisor } = filters;
  if (search) params.set("q", search);
  if (status.length > 0) params.set("status", status.join(","));
  if (course.length > 0) params.set("course", course.join(","));
  if (advisor.length > 0) params.set("advisor", advisor.join(","));
  if (from) params.set("from", new Date(`${from}T00:00:00`).toISOString());
  if (to) params.set("to", new Date(`${to}T23:59:59.999`).toISOString());
  return params.toString();
}

/** How many filters (and the search) are set. */
export function countActiveFilters(filters: SlotChangeFilters) {
  let count = 0;
  if (filters.search) count += 1;
  count += filters.status.length;
  count += filters.course.length;
  count += filters.advisor.length;
  if (filters.from || filters.to) count += 1;
  return count;
}
