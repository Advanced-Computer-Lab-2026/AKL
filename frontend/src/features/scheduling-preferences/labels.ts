import type {
  Day,
  PreferenceItem,
  PreferenceKind,
  SlotType,
  StudentPreferences,
} from "./types";

export const DAY_LABEL: Record<Day, string> = {
  SATURDAY: "Saturday",
  SUNDAY: "Sunday",
  MONDAY: "Monday",
  TUESDAY: "Tuesday",
  WEDNESDAY: "Wednesday",
  THURSDAY: "Thursday",
};

export const SLOT_TYPE_LABEL: Record<SlotType, string> = {
  LECTURE: "Lecture",
  TUTORIAL: "Tutorial",
  LAB: "Lab",
};

export const KIND_LABEL: Record<PreferenceKind, string> = {
  PREFERRED_DAY: "Preferred day",
  AVOIDED_DAY: "Day to avoid",
  DESIRED_DAY_OFF: "Day off",
  PREFERRED_TIME_RANGE: "Preferred time",
  AVOIDED_TIME_RANGE: "Time to avoid",
  PREFERRED_GROUP: "Preferred group",
};

const SEASON_LABEL = { WINTER: "Winter", SPRING: "Spring", SUMMER: "Summer" };

/** "08:30" -> "8:30" */
function formatTime(time: string) {
  return time.replace(/^0/, "");
}

/** The value part of a preference, e.g. "Sunday" or "8:30–11:45 on Monday". */
export function describePreference(item: PreferenceItem) {
  switch (item.kind) {
    case "PREFERRED_DAY":
    case "AVOIDED_DAY":
    case "DESIRED_DAY_OFF":
      return DAY_LABEL[item.day];
    case "PREFERRED_TIME_RANGE":
    case "AVOIDED_TIME_RANGE": {
      const range = `${formatTime(item.startTime)}–${formatTime(item.endTime)}`;
      return item.day
        ? `${range} on ${DAY_LABEL[item.day]}`
        : `${range}, any day`;
    }
    case "PREFERRED_GROUP": {
      const course = item.course?.courseCode ?? "A deleted course";
      return `${course}, ${SLOT_TYPE_LABEL[item.slotType]} group ${item.groupNumber}`;
    }
  }
}

export function formatPreferenceTerm(term: StudentPreferences["term"]) {
  if (!term) return null;
  return `${SEASON_LABEL[term.season]} ${term.academicYear.replace("-", "–")}`;
}

/** "9 Oct 2026, 14:05" */
export function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
