/** GET /api/students/me/term; null between terms. */
export interface TermDates {
  academicYear: string;
  season: "WINTER" | "SPRING" | "SUMMER";
  teachingStart: string;
  teachingEnd: string;
  advisingDeadline: string;
  swapDeadline: string;
}

export interface NeedsYouItem {
  id: string;
  title: string;
  detail: string;
  href: string;
  /** ISO date the action must happen by */
  deadline?: string;
}
