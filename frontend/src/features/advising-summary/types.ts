/** GET /students/:studentId/advising-summary (Req 59). */

export interface CreditHours {
  semester: number;
  /** The standard hours for the semester; null for semesters 1-2, where none is defined. */
  standard: number | null;
  /** What the student may take: the standard, or 25% fewer on probation. null with no standard. */
  allowed: number | null;
  isReduced: boolean;
  /** Why the hours are reduced; null when the student isn't on probation. */
  probation: {
    reason: "STANDING" | "GPA";
    gpa: number | null;
    threshold: number;
  } | null;
  canReceiveExtraHours: boolean;
  /** The ceiling on a schedule, with or without extra hours. */
  maxHours: number;
}

interface CourseSummary {
  code: string;
  name: string;
}

export interface BachelorProject {
  isEligible: boolean;
  /** One sentence: why the student is or isn't eligible. */
  summary: string;
  /** What is in the way; empty when eligible. */
  reasons: string[];
  /** Every English course that must be complete; one the catalogue lacks has no name. */
  english: {
    code: string;
    name: string | null;
    isComplete: boolean;
    isMissingFromCatalogue?: boolean;
  }[];
  /** Failed courses of semesters 1-6 still to pass. */
  failedCourses: CourseSummary[];
  /** Semester 1-6 courses never taken, unattended or in progress. */
  notCompletedCourses: CourseSummary[];
  completedCount: number;
  totalCount: number;
  maxFailedAllowed: number;
}

export interface AdvisingSummary {
  advisingReason: string | null;
  schedule: { workflowStatus: string; lastUpdatedAt: string | null };
  creditHours: CreditHours;
  bachelorProject: BachelorProject;
}
