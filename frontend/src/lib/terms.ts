interface TermName {
  /** "WINTER", "SPRING" or "SUMMER" */
  season: string;
  /** "2025-2026" */
  academicYear?: string;
}

/**
 * The calendar year a term falls in: in "2025-2026", Winter is 2025 and
 * Spring and Summer are 2026.
 */
export function termYear({ season, academicYear = "" }: TermName) {
  const [first, second = first] = academicYear.split("-");
  return season.toUpperCase() === "WINTER" ? first : second;
}

/** "Winter 2025". Terms are always named this way, never with the year range. */
export function formatTerm(term: TermName) {
  const season =
    term.season.charAt(0).toUpperCase() + term.season.slice(1).toLowerCase();
  return `${season} ${termYear(term)}`.trim();
}
