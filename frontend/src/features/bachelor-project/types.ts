export type ProjectSeason = "WINTER" | "SPRING";

/** The one term a project is taken in. */
export interface ProjectTerm {
  season: ProjectSeason;
  /** "2026-2027" */
  academicYear: string;
}

export interface CourseBrief {
  code: string;
  name: string;
}

export interface EnglishRequirement {
  code: string;
  name: string | null;
  isComplete: boolean;
  isMissingFromCatalogue?: boolean;
}

/** GET /students/:studentId/bachelor-project (Req 60). */
export interface BachelorProjectState {
  /** The student's project and where its term is; null when there is none. */
  project:
    | (ProjectTerm & {
        addedAt: string;
        timing: "THIS_TERM" | "UPCOMING" | "PAST";
      })
    | null;
  eligibility: {
    isEligible: boolean;
    /** One sentence: why the student is or isn't eligible. */
    summary: string;
    /** What is in the way; empty when eligible. */
    reasons: string[];
    english?: EnglishRequirement[];
    failedCourses?: CourseBrief[];
    notCompletedCourses?: CourseBrief[];
    completedCount?: number;
    totalCount?: number;
    maxFailedAllowed?: number;
  };
  /** The next Winter and Spring, counting the current term. */
  options: (ProjectTerm & { isThisTerm: boolean; canChoose: boolean })[];
  /** What a student may take with the project. */
  limits: { maxCore: number; maxHumanities: number };
  workflowStatus: string;
  /** False for this term's project once its schedule is no longer a draft. */
  canRemove: boolean;
  editBlock: string | null;
}
