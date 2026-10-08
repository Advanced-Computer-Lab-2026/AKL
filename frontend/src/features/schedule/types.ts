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
  courses: { course: { id: string; code: string; name: string } }[];
  week: Record<Day, ScheduleSession[]>;
  daysOff: Day[];
}

export interface TemplateEntry {
  offering: string;
  lectureSlot?: string | null;
  tutorialSlot?: string | null;
  labSlot?: string | null;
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
  entries: { offering: string; lectureSlot: string | null }[];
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
    labSlot: string | null;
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
}

export interface OfferingOption {
  offering: string;
  courseCode: string;
  courseName: string;
  slots: SlotOption[];
}

export interface DraftEntryInput {
  offering: string;
  lectureSlot: string | null;
  tutorialSlot: string | null;
  labSlot: string | null;
}
