export const DAYS = [
  "SATURDAY",
  "SUNDAY",
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
] as const;

export type Day = (typeof DAYS)[number];

export interface ScheduleSession {
  courseCode: string;
  courseName: string;
  type: "LECTURE" | "TUTORIAL" | "LAB";
  groupNumber: number;
  day: Day;
  /** "HH:MM", 24-hour. */
  startTime: string;
  endTime: string;
  room: string;
}

export type SlotType = ScheduleSession["type"];

export interface ScheduleView {
  id: string;
  student: { id: string; fullName: string };
  scheduleType: string;
  workflowStatus: string;
  /** The picked offerings and slots, for editing a draft. */
  entries: TemplateEntry[];
  groupNumber: number | null;
  /** A normal student's tutorial: their template ("T2"). null for advising schedules. */
  tutorial: string | null;
  courses: { course: { id: string; code: string; name: string } }[];
  week: Record<Day, ScheduleSession[]>;
  daysOff: Day[];
}

/** One schedule a normal student could swap into (Req 34): a published template. */
export interface SwapOption {
  /** What a later swap request will reference. */
  templateId: string;
  groupNumber: number;
  /** The template, e.g. "T2". */
  tutorial: string;
  courses: ScheduleView["courses"];
  week: Record<Day, ScheduleSession[]>;
  daysOff: Day[];
}

export interface SwapOptions {
  term: { academicYear: string; season: string };
  /** The student's own schedule, shown for context and never offered. */
  current: {
    templateId: string | null;
    groupNumber: number | null;
    tutorial: string | null;
  };
  /** Sorted by group number, then tutorial. Empty when none match. */
  options: SwapOption[];
}

export interface TemplateEntry {
  offering: string;
  lectureSlot?: string | null;
  tutorialSlot?: string | null;
  labSlot?: string | null;
  /** Second slot of a type, for courses with 4-5 weekly hours of it. */
  lectureSlot2?: string | null;
  tutorialSlot2?: string | null;
  labSlot2?: string | null;
}

export interface GroupSummary {
  major: string;
  semester: number;
  groupNumber: number;
}

/** The lectures shared by a study group; entries only ever carry `lectureSlot`. */
export interface GroupSchedule extends GroupSummary {
  _id: string;
  entries: TemplateEntry[];
}

export interface GroupScheduleInput extends GroupSummary {
  entries: {
    offering: string;
    lectureSlot: string | null;
    lectureSlot2: string | null;
  }[];
}

/** One tutorial/lab variant of a group schedule; lectures are copied from the group. */
export interface ScheduleTemplate {
  _id: string;
  groupSchedule: string;
  /** Summary of the group schedule, included by the list and detail endpoints. */
  group?: GroupSummary;
  templateIdentifier: string;
  publicationStatus: "PUBLISHED" | "UNPUBLISHED";
  entries: TemplateEntry[];
}

export interface TemplateInput {
  /** Sent when creating, or when moving the template to another group. */
  groupSchedule?: string;
  templateIdentifier: string;
  publicationStatus: ScheduleTemplate["publicationStatus"];
  entries: {
    offering: string;
    tutorialSlot: string | null;
    tutorialSlot2: string | null;
    labSlot: string | null;
    labSlot2: string | null;
  }[];
}

export interface SlotOption {
  id: string;
  type: SlotType;
  groupNumber: number;
  day: Day;
  startTime: string;
  endTime: string;
  room: string;
  maxCapacity: number;
  /** Seats still free. Processed schedules hold seats; drafts do not. */
  remaining: number;
}

export interface OfferingOption {
  offering: string;
  courseCode: string;
  courseName: string;
  majors: string[];
  recommendedSemester: number;
  /** Whether the course is normally offered in the current term's season. */
  isInSeason: boolean;
  lectureHours: number;
  tutorialHours: number;
  labHours: number;
  slots: SlotOption[];
}

/** GET /students/:studentId/credit-hours: an advising student's hour limits. */
export interface CreditHours {
  /** The standard allowance; null for semesters 1–2, where none is defined. */
  allowed: number | null;
  /** Hours granted by approved and settled extra-hours requests. */
  extra: number;
  /** An open extra-hours request's hours, not usable yet. */
  pendingExtra: number;
  /** Hard ceiling, with or without extra hours. */
  maxHours: number;
  /** Probation or GPA >= 3.7: reduced allowance, no extra hours. */
  probation: boolean;
}

export interface DraftEntryInput {
  offering: string;
  lectureSlot: string | null;
  tutorialSlot: string | null;
  labSlot: string | null;
}
