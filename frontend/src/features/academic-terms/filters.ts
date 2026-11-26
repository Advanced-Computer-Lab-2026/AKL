import { formatTerm } from "@/lib/terms";
import { type Season } from "@/lib/academic-enums";

import { TERM_STATUS_LABEL } from "./labels";
import type { AcademicTerm, TermStatus } from "./types";

export interface TermFilters {
  season: Season[];
  status: TermStatus[];
}

export const EMPTY_TERM_FILTERS: TermFilters = { season: [], status: [] };

/**
 * Terms matching the search (every word must appear in "2026-2027 Winter
 * Current") and the filters (all of them, AND).
 */
export function filterTerms(
  terms: readonly AcademicTerm[],
  searchTerm: string,
  filters: TermFilters,
) {
  const words = searchTerm.toLocaleLowerCase().split(/\s+/).filter(Boolean);

  return terms.filter((term) => {
    const text =
      `${formatTerm(term)} ${term.academicYear} ${TERM_STATUS_LABEL[term.status]}`.toLocaleLowerCase();
    return (
      words.every((word) => text.includes(word)) &&
      (filters.season.length === 0 || filters.season.includes(term.season)) &&
      (filters.status.length === 0 || filters.status.includes(term.status))
    );
  });
}

/** Filters set plus the search if there is one: the number shown on the filter button. */
export function countActiveTermFilters(
  searchTerm: string,
  filters: TermFilters,
) {
  let count = 0;
  if (searchTerm.trim()) count += 1;
  count += filters.season.length;
  count += filters.status.length;
  return count;
}
