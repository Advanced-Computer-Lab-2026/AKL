/** Shapes returned by GET /api/students/{me|:id}/academic-history. */

export type Season = "WINTER" | "SPRING" | "SUMMER";

export type Grade =
  | "Ap"
  | "A"
  | "Am"
  | "Bp"
  | "B"
  | "Bm"
  | "Cp"
  | "C"
  | "Cm"
  | "Dp"
  | "D"
  | "Dm"
  | "F";

export type ExamSitting = "REGULAR" | "FIRST_MAKEUP" | "SECOND_MAKEUP";

export interface AcademicTerm {
  /** e.g. "2025-2026" */
  academicYear: string;
  season: Season;
}

export interface CourseSummary {
  courseId: string;
  courseCode: string;
  name: string;
}

export interface CompletedCourse extends CourseSummary {
  creditHours: number;
  term: AcademicTerm | null;
  status: "PASSED" | "FAILED" | "UNATTENDED";
  /** Latest exam result; null when none was recorded */
  result: { grade: Grade; gradePoints: number; sitting: ExamSitting } | null;
}

export interface CurrentCourse extends CourseSummary {
  creditHours: number;
  term: AcademicTerm | null;
}

export interface RemainingCourse extends CourseSummary {
  creditHours: number;
  courseType: "CORE" | "ELECTIVE" | "HUMA";
  recommendedSemester: number;
  offeringSeasons: Season[];
  prerequisites: CourseSummary[];
}

export interface AcademicHistoryStudent {
  /** Database id, used in staff URLs */
  id: string;
  fullName: string;
  email: string;
  /** GUC student ID, e.g. "55-4321" */
  studentId: string;
  major: string;
  currentSemester: number;
  gpa: number | null;
  completedCreditHours: number;
  advisor: { id: string; fullName: string; email: string } | null;
}

/* Transcripts: GET /api/students/{me|:id}/transcripts[/:academicYear] */

export interface TranscriptStudent {
  id: string;
  fullName: string;
  studentId: string;
  major: string;
}

export interface TranscriptYears {
  student: TranscriptStudent;
  /** Oldest first, e.g. ["2024-2025", "2025-2026"] */
  academicYears: string[];
}

export interface TranscriptCourse extends CourseSummary {
  creditHours: number;
  grade: Grade;
  gradePoints: number;
  passed: boolean;
}

export interface TranscriptSitting {
  sitting: ExamSitting;
  courses: TranscriptCourse[];
}

export interface TranscriptTerm {
  season: Season;
  /** Only sittings that have results, in order: regular, first, second makeup */
  sittings: TranscriptSitting[];
}

export interface Transcript {
  student: TranscriptStudent;
  academicYear: string;
  /** Only terms the student attended, in order: winter, spring, summer */
  terms: TranscriptTerm[];
}

/* Mandatory-course candidates: GET /api/students/:id/mandatory-courses (#61) */

export interface CourseAttempt {
  term: AcademicTerm | null;
  status: "FAILED" | "UNATTENDED";
  result: { grade: Grade; gradePoints: number; sitting: ExamSitting } | null;
}

export type RemovalReason =
  | "MAKEUP_ELIGIBILITY"
  | "DEFERRAL_OVER_157_HOURS"
  | "DEFERRAL_RESTRICTED_PAIR";

export interface RemovalReasonEligibility {
  allowed: boolean;
  hint: string;
}

/** An advisor's request to drop a mandatory course; only an approved one removes it. */
export interface RemovalRequest {
  id: string;
  reason: RemovalReason;
  status: "PENDING" | "APPROVED" | "REJECTED";
}

/** A non-mandatory course the student may take this term. */
export interface EligibleCourse {
  courseId: string;
  offeringId: string;
  courseCode: string;
  name: string;
  creditHours: number;
  recommendedSemester: number;
  prerequisites: string[];
  inDraft: boolean;
}

/** One row of the coordinator's removal-request list. */
export interface RemovalRequestRow extends RemovalRequest {
  student: { id: string; fullName: string; studentId: string | null };
  course: { id: string; code: string; name: string };
  note: string | null;
  requestedBy: { id: string; fullName: string; email: string } | null;
  createdAt: string;
  responseNote: string | null;
  decidedBy: string | null;
  decidedAt: string | null;
}

export interface MandatoryCourse extends CourseSummary {
  creditHours: number;
  offeringSeasons: Season[];
  prerequisites: CourseSummary[];
  latestStatus: "FAILED" | "UNATTENDED";
  /** Oldest first */
  attempts: CourseAttempt[];
  /** The latest request this term (pending or rejected); null if none. */
  removalRequest: RemovalRequest | null;
  /** Per-reason eligibility and explanation computed for this student and term. */
  reasonEligibility?: Record<RemovalReason, RemovalReasonEligibility>;
}

export interface MandatoryCourses {
  student: TranscriptStudent;
  /** The student's current advisor: the only one who may request removals. */
  advisorId: string | null;
  completedCreditHours?: number;
  mandatoryCourses: MandatoryCourse[];
  totalCreditHours: number;
}

export interface AcademicHistory {
  student: AcademicHistoryStudent;
  completedCourses: CompletedCourse[];
  currentCourses: CurrentCourse[];
  remainingCourses: RemainingCourse[];
}
