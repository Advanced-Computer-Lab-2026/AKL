/** Shapes from the scheduling-preference endpoints (#57, #58). */

export type Day =
  "SATURDAY" | "SUNDAY" | "MONDAY" | "TUESDAY" | "WEDNESDAY" | "THURSDAY";

export type SlotType = "LECTURE" | "TUTORIAL" | "LAB";

export interface CourseRef {
  courseId: string;
  courseCode: string;
  name: string;
}

export type DayPreference = {
  kind: "PREFERRED_DAY" | "AVOIDED_DAY" | "DESIRED_DAY_OFF";
  priority: number;
  day: Day;
};

export type TimeRangePreference = {
  kind: "PREFERRED_TIME_RANGE" | "AVOIDED_TIME_RANGE";
  priority: number;
  /** null = any day */
  day: Day | null;
  /** "HH:mm" */
  startTime: string;
  endTime: string;
};

export type GroupPreference = {
  kind: "PREFERRED_GROUP";
  priority: number;
  /** null if the course was deleted since */
  course: CourseRef | null;
  slotType: SlotType;
  groupNumber: number;
};

export type PreferenceItem =
  DayPreference | TimeRangePreference | GroupPreference;

export type PreferenceKind = PreferenceItem["kind"];

export interface SubmittedPreferences {
  /** Highest priority (1) first */
  items: PreferenceItem[];
  note: string | null;
  submittedAt: string;
  updatedAt: string;
}

/** GET /api/students/:studentId/scheduling-preferences (#58) */
export interface StudentPreferences {
  student: { id: string; fullName: string; studentId: string };
  /** The term in progress; null when there is none */
  term: { academicYear: string; season: "WINTER" | "SPRING" | "SUMMER" } | null;
  /** null until the student submits */
  preferences: SubmittedPreferences | null;
}

/** GET /api/students/me/scheduling-preferences (#57) */
export interface MyPreferences {
  /** The term in progress; null when there is none */
  term: {
    academicYear: string;
    season: "WINTER" | "SPRING" | "SUMMER";
    advisingDeadline: string;
  } | null;
  /** True until the advising deadline passes */
  isOpen: boolean;
  /** null until the first submission */
  preferences: SubmittedPreferences | null;
}

/** One item as PUT /api/students/me/scheduling-preferences expects it. */
export type PreferenceItemInput =
  | { kind: DayPreference["kind"]; priority: number; day: Day }
  | {
      kind: TimeRangePreference["kind"];
      priority: number;
      day?: Day;
      startTime: string;
      endTime: string;
    }
  | {
      kind: "PREFERRED_GROUP";
      priority: number;
      course: string;
      slotType: SlotType;
      groupNumber: number;
    };
