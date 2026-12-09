export const DAYS = [
  "SATURDAY",
  "SUNDAY",
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
] as const;

export type Day = (typeof DAYS)[number] | "FRIDAY";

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

export interface RequestSlot {
  _id: string;
  day: string;
  startTime: string;
  endTime: string;
  room: string;
  groupNumber: number;
}

export type SlotChangeStatus =
  "PENDING" | "APPROVED" | "REJECTED" | "WITHDRAWN";

/** Existing slot-change records returned by the student and staff APIs. */
export interface SlotChangeRequest {
  _id: string;
  course: { code: string; name: string } | null;
  offering: string;
  componentType: SlotType;
  currentSlot: RequestSlot | null;
  replacementSlot?: RequestSlot | null;
  /** The slot the student asked to change to, if they named one. */
  requestedSlot?: RequestSlot | null;
  preferenceNote: string;
  createdAt: string;
  status: SlotChangeStatus;
  response?: string;
}

export interface SlotChangeRequestList {
  requests: SlotChangeRequest[];
  canRequest: boolean;
  advisingDeadline: string | null;
  /** Every slot of the schedule's offerings, for choosing the slot to change to. */
  slotOptions?: (SlotOption & { offering: string })[];
}

export interface ScheduleView {
  id: string;
  student: { id: string; fullName: string };
  scheduleType: string;
  workflowStatus: string;
  /** What staff are shown: the status refined by a pending approval or payment choice (Req 59). */
  calculatedStatus?: string;
  /** The picked offerings and slots, for editing a draft. */
  entries: TemplateEntry[];
  /** Slots this schedule holds a seat in (advising drafts hold seats once saved). */
  reservedSlots?: string[];
  /**
   * A submitted or accepted graduation plan fixes this term's courses: a
   * reopened draft may change slots only. Null (or absent) when none does.
   */
  graduationPlanLock?: { status: "SUBMITTED" | "ACCEPTED" } | null;
  /** Ready for Student Review and not yet processed: slot changes may be requested. */
  canRequestSlotChange?: boolean;
  /** The bachelor project on this schedule and the season it is taken in (Req 60). */
  bachelorProject?: {
    season: "WINTER" | "SPRING";
    academicYear: string;
    addedAt: string;
    /** False when it is saved for a later term, which leaves this one unchanged. */
    isThisTerm: boolean;
  } | null;
  groupNumber: number | null;
  /** Group of the tutorial assignment; lectures keep their original group. */
  tutorialGroupNumber?: number | null;
  /** The student's confirmed tutorial, independent of their lecture group. */
  tutorial: string | null;
  courses: { course: { id: string; code: string; name: string } }[];
  week: Record<Day, ScheduleSession[]>;
  daysOff: Day[];
}

/** A published tutorial preview; lecture and lab slots remain the student's own. */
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
  /** The course id; sent with a student's schedule entries. */
  course?: string | null;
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
  /** A humanities course (German, Seminar, …); every other course is core. */
  isHumanities: boolean;
  slots: SlotOption[];
}

/** GET /students/:studentId/credit-hours: an advising student's hour limits. */
export interface CreditHours {
  /** The standard allowance; null for semesters 1-2, where none is defined. */
  allowed: number | null;
  /** Hours granted by approved and settled extra-hours requests. */
  extra: number;
  /** An open extra-hours request's hours, not usable yet. */
  pendingExtra: number;
  /** Hard ceiling, with or without extra hours. */
  maxHours: number;
  /** Present in the bachelor project's term: every course is then extra hours (`allowed` is 0). */
  bachelorProject?: {
    season: "WINTER" | "SPRING";
    /** At most this many core and humanities courses with the project. */
    maxCore: number;
    maxHumanities: number;
  };
  /** Probation or GPA >= 3.7: reduced allowance, no extra hours. */
  probation: boolean;
}

/** GET /students/:studentId/course-eligibility: which offerings the student may take. */
export interface CourseEligibility {
  term: { academicYear: string; season: string };
  offerings: {
    offering: string;
    eligible: boolean;
    /** False when a reason blocks saving a draft with this course. */
    canSave: boolean;
    /**
     * Why not, one per broken rule, e.g. "recommended for semester 7; …".
     * `blocksSave: false` would be a warning only (saveable, but blocks
     * marking ready); every course-level reason blocks saving today.
     */
    reasons: { code: string; reason: string; blocksSave: boolean }[];
  }[];
}

export type ValidationCategory =
  | "MANDATORY_COURSES"
  | "REQUIRED_SLOTS"
  | "PREREQUISITES"
  | "OFFERINGS"
  | "CLASHES"
  | "CAPACITY"
  | "CREDIT_HOURS"
  | "BACHELOR_PROJECT"
  | "EXTRA_HOURS"
  | "SLOT_CHANGE_REQUESTS";

export interface ValidationIssue {
  category: ValidationCategory;
  code: string;
  message: string;
  /** The course code the issue is about, when there is one. */
  course?: string;
  /** What happens next, shown as bullets under the message. */
  steps?: string[];
}

/** GET /extra-hours/students/:studentId/validation: everything blocking processing. */
export interface ScheduleValidation {
  valid: boolean;
  workflowStatus: string;
  /** Grouped by category, in a fixed order. */
  issues: ValidationIssue[];
  hours: {
    total: number;
    /** null for semesters 1-2, where no allowance is defined. */
    allowed: number | null;
    extra: number;
    limit: number | null;
  };
}

export interface DraftEntryInput {
  offering: string;
  lectureSlot: string | null;
  tutorialSlot: string | null;
  labSlot: string | null;
}

/** Req 116: Supported OAuth 2.0 third-party calendar providers. */
export type CalendarProvider = "GOOGLE";

export interface CalendarConnectionSummary {
  provider: CalendarProvider;
  connectedEmail: string | null;
  lastSyncedAt: string | null;
  lastSyncedTermId: string | null;
  syncedEventsCount: number;
}

export interface CalendarConnectionStatus {
  connected: boolean;
  provider: CalendarProvider | null;
  connectedEmail: string | null;
  calendarId: string | null;
  lastSyncedAt: string | null;
  lastSyncedTermId: string | null;
  syncedEventsCount: number;
  connections: CalendarConnectionSummary[];
  supportedProviders: CalendarProvider[];
  universityTimezone: string;
}

export interface CalendarOAuthUrlResponse {
  provider: CalendarProvider;
  authorizationUrl: string;
  state: string;
  mode: "live" | "sandbox";
}

export interface CalendarSyncedEventItem {
  slotGroupId: string;
  summary: string;
  location: string;
  description: string;
  start: { dateTime: string; timeZone: string };
  end: { dateTime: string; timeZone: string };
  recurrence: string[];
  teachingPeriod: {
    teachingStart: string;
    teachingEnd: string;
    timeZone: string;
  };
  courseCode: string;
  courseName: string;
  slotType: SlotType;
  groupNumber: number;
  day: Day;
  startTime: string;
  endTime: string;
  room: string;
  instructors: string[];
}

export interface CalendarSyncResult {
  provider: CalendarProvider;
  connectedEmail: string | null;
  syncedEventsCount: number;
  timeZone: string;
  teachingStart: string;
  teachingEnd: string;
  lastSyncedAt: string;
  events: CalendarSyncedEventItem[];
}

/** One class a generated week holds: the slots picked for a course and type. */
export interface GeneratedSession {
  courseCode: string;
  type: "LECTURE" | "TUTORIAL" | "LAB";
  slots: {
    groupNumber: number;
    day: string;
    startTime: string;
    endTime: string;
    room: string;
  }[];
}

/** The plan the schedule generator returns (previewed or saved). */
export interface GeneratedPlan {
  major: string;
  semester: number;
  cohortSize: number;
  /** Templates only: the fewest every group needs with these slots; asking for fewer is refused. */
  minimumTemplatesPerGroup?: number;
  /** Groups only: the fewest groups the lecture halls allow; asking for fewer is refused. */
  minimumGroups?: number;
  templateCount: number;
  groups: {
    groupNumber: number;
    students: number;
    lectures: GeneratedSession[];
    templates: {
      templateIdentifier: string;
      students: number;
      /** Idle periods between classes over the week, and days with classes. */
      gaps: number;
      days: number;
      sessions: GeneratedSession[];
    }[];
  }[];
}

export interface GeneratorInput {
  major: string;
  semester: number;
  cohortSize: number;
  /** Number of groups; never below the plan's minimum. */
  groupCount?: number;
  /** Tutorial templates per group; never below the plan's minimum. */
  templatesPerGroup?: number;
}

/** What auto-filling an advising student's draft produced (or would produce with dryRun). */
export interface AutoDraftResult {
  saved: boolean;
  entries: {
    offering: string;
    lectureSlot?: string;
    tutorialSlot?: string;
    labSlot?: string;
  }[];
  workflowStatus: string;
  courses: {
    courseCode: string;
    name: string;
    mandatory: boolean;
    creditHours: number;
  }[];
  dropped: { courseCode: string; creditHours: number; reason: string }[];
  hours: {
    total: number;
    allowed: number | null;
    reserve: number;
    spare: number | null;
  };
  week: { gaps: number; days: number };
}
