export type ProjectSeason = "WINTER" | "SPRING";

/** GET /students/:studentId/bachelor-project (Req 60). */
export interface BachelorProjectState {
  /** The project on this term's schedule; null when there is none. */
  project: { season: ProjectSeason; addedAt: string } | null;
  eligibility: {
    isEligible: boolean;
    /** One sentence: why the student is or isn't eligible. */
    summary: string;
    /** What is in the way; empty when eligible. */
    reasons: string[];
  };
  seasons: ProjectSeason[];
  /** What a student may take with the project. */
  limits: { maxCore: number; maxHumanities: number };
  workflowStatus: string;
  /** False once the schedule is no longer a draft. */
  canEdit: boolean;
  editBlock: string | null;
}
