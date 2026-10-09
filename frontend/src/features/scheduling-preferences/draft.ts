import type {
  Day,
  PreferenceItem,
  PreferenceItemInput,
  PreferenceKind,
  SlotType,
} from "./types";

/** Same limits as the backend's schedulingPreference.validator.js */
export const MAX_ITEMS = 40;
export const MAX_NOTE_LENGTH = 1000;

/**
 * One preference while it is being edited. Every field exists so switching
 * the kind keeps what was typed; only the kind's own fields are sent.
 * The list order is the priority (first = 1).
 */
export interface DraftItem {
  /** Local key for React; not sent. */
  key: string;
  kind: PreferenceKind;
  day: Day | "";
  startTime: string;
  endTime: string;
  courseId: string;
  slotType: SlotType | "";
  groupNumber: string;
}

const DAY_KINDS: readonly PreferenceKind[] = [
  "PREFERRED_DAY",
  "AVOIDED_DAY",
  "DESIRED_DAY_OFF",
];
const TIME_KINDS: readonly PreferenceKind[] = [
  "PREFERRED_TIME_RANGE",
  "AVOIDED_TIME_RANGE",
];

export function isDayKind(kind: PreferenceKind) {
  return DAY_KINDS.includes(kind);
}

export function isTimeKind(kind: PreferenceKind) {
  return TIME_KINDS.includes(kind);
}

export function newDraft(kind: PreferenceKind = "PREFERRED_DAY"): DraftItem {
  return {
    key: crypto.randomUUID(),
    kind,
    day: "",
    startTime: "",
    endTime: "",
    courseId: "",
    slotType: "",
    groupNumber: "",
  };
}

/** A saved item (from GET) as an editable draft. */
export function toDraft(item: PreferenceItem): DraftItem {
  const draft = { ...newDraft(item.kind) };
  switch (item.kind) {
    case "PREFERRED_DAY":
    case "AVOIDED_DAY":
    case "DESIRED_DAY_OFF":
      return { ...draft, day: item.day };
    case "PREFERRED_TIME_RANGE":
    case "AVOIDED_TIME_RANGE":
      return {
        ...draft,
        day: item.day ?? "",
        startTime: item.startTime,
        endTime: item.endTime,
      };
    case "PREFERRED_GROUP":
      return {
        ...draft,
        // A course deleted since the student saved can't be re-sent.
        courseId: item.course?.courseId ?? "",
        slotType: item.slotType,
        groupNumber: String(item.groupNumber),
      };
  }
}

/** Time ranges must fall within the teaching day; the backend enforces the same limits. */
export const EARLIEST_TIME = "08:00";
export const LATEST_TIME = "18:00";

const isWithinDay = (time: string) =>
  time >= EARLIEST_TIME && time <= LATEST_TIME;

/** Why a draft can't be saved, or null when it's fine. */
export function validateDraft(draft: DraftItem): string | null {
  if (isDayKind(draft.kind)) {
    return draft.day ? null : "Choose a day.";
  }
  if (isTimeKind(draft.kind)) {
    if (!draft.startTime || !draft.endTime)
      return "Enter a start and end time.";
    if (!isWithinDay(draft.startTime) || !isWithinDay(draft.endTime))
      return "Times must be between 8:00 AM and 6:00 PM.";
    return draft.startTime < draft.endTime
      ? null
      : "The start time must be before the end time.";
  }
  if (!draft.courseId) return "Choose a course.";
  if (!draft.slotType) return "Choose lecture, tutorial or lab.";
  const group = Number(draft.groupNumber);
  return Number.isInteger(group) && group >= 1
    ? null
    : "Enter a group number of 1 or more.";
}

/** The draft as the PUT body expects it; priority comes from its position. */
export function toInput(
  draft: DraftItem,
  priority: number,
): PreferenceItemInput {
  if (isDayKind(draft.kind)) {
    return {
      kind: draft.kind as "PREFERRED_DAY",
      priority,
      day: draft.day as Day,
    };
  }
  if (isTimeKind(draft.kind)) {
    return {
      kind: draft.kind as "PREFERRED_TIME_RANGE",
      priority,
      ...(draft.day ? { day: draft.day } : {}),
      startTime: draft.startTime,
      endTime: draft.endTime,
    };
  }
  return {
    kind: "PREFERRED_GROUP",
    priority,
    course: draft.courseId,
    slotType: draft.slotType as SlotType,
    groupNumber: Number(draft.groupNumber),
  };
}
