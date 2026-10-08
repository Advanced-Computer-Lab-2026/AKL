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
  workflowStatus: string;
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

export interface ScheduleTemplate {
  _id: string;
  major: string;
  semester: number;
  groupNumber: number;
  publicationStatus: "PUBLISHED" | "UNPUBLISHED";
  entries: TemplateEntry[];
}

export type TemplateInput = Omit<ScheduleTemplate, "_id">;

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
