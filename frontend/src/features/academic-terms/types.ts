import type { Season } from "@/lib/academic-enums";

export type TermStatus = "UPCOMING" | "CURRENT" | "PAST";

/** The six calendar dates of a term, as "YYYY-MM-DD" (what <input type="date"> uses). */
export interface TermDates {
  termStart: string;
  termEnd: string;
  teachingStart: string;
  teachingEnd: string;
  advisingDeadline: string;
  swapDeadline: string;
}

export interface AcademicTerm extends TermDates {
  id: string;
  academicYear: string;
  season: Season;
  status: TermStatus;
}

/** Everything the create form collects. */
export interface TermInput extends TermDates {
  academicYear: string;
  season: Season;
}

export type TermFormField = keyof TermInput;
