import { formatTerm } from "@/lib/terms";

import {
  DAYS,
  type Day,
  type GroupSchedule,
  type GroupSummary,
  type OfferingOption,
  type ScheduleSession,
  type ScheduleTemplate,
  type ScheduleView,
  type SlotOption,
  type SlotType,
} from "./types";
import { formatClockRange } from "@/lib/dateTime";

export const DAY_LABEL: Record<Day, string> = {
  SATURDAY: "Sat",
  SUNDAY: "Sun",
  MONDAY: "Mon",
  TUESDAY: "Tue",
  WEDNESDAY: "Wed",
  THURSDAY: "Thu",
  FRIDAY: "Fri",
};

export function groupLabel({ major, semester, groupNumber }: GroupSummary) {
  return `${major} · Semester ${semester} · Group ${groupNumber}`;
}

const PROCESSED_STANDARD_STATUSES = new Set([
  "SCHEDULE_ASSIGNED",
  "SWAP_COMPLETED",
  "SWAP_WITHDRAWN",
  "SWAP_EXPIRED",
]);

/**
 * Req 116: Whether a student's schedule is finalized/processed and ready to be
 * synchronized to a third-party calendar.
 */
export function isProcessedSchedule(
  schedule: Pick<ScheduleView, "scheduleType" | "workflowStatus"> | null,
) {
  if (!schedule) return false;
  if (schedule.scheduleType === "STANDARD") {
    return PROCESSED_STANDARD_STATUSES.has(schedule.workflowStatus);
  }
  if (schedule.scheduleType === "ADVISING") {
    return schedule.workflowStatus === "PROCESSED";
  }
  return false;
}

/**
 * Explains why calendar synchronization is unavailable when a student has no
 * schedule or when their schedule has not been processed yet; null when enabled.
 */
export function calendarSyncDisabledReason(
  schedule: ScheduleView | null,
  baseReason: string | null,
) {
  if (baseReason !== null) return baseReason;
  if (!schedule) return "There is no schedule to synchronize yet.";
  if (!isProcessedSchedule(schedule)) {
    return "Only a processed schedule can be synchronized to your calendar.";
  }
  return null;
}

/**
 * "Bachelor project in Winter" when it is taken this term, "Bachelor project
 * planned for Spring 2027" when it is saved for later, or null (Req 60).
 */
export function bachelorProjectLabel(
  schedule: Pick<ScheduleView, "bachelorProject">,
) {
  const project = schedule.bachelorProject;
  if (!project) return null;
  if (!project.isThisTerm) {
    return `Bachelor project planned for ${formatTerm(project)}`;
  }
  return `Bachelor project in ${project.season === "WINTER" ? "Winter" : "Spring"}`;
}

/** "Group 1 · Tutorial 2", or just the parts the schedule has; null when it has neither. */
export function scheduleGroupLabel(
  schedule: Pick<
    ScheduleView,
    "groupNumber" | "tutorial" | "tutorialGroupNumber"
  >,
) {
  const parts = [
    schedule.groupNumber !== null ? `Group ${schedule.groupNumber}` : null,
    schedule.tutorial
      ? `Tutorial ${schedule.tutorial}${schedule.tutorialGroupNumber != null && schedule.tutorialGroupNumber !== schedule.groupNumber ? ` (Group ${schedule.tutorialGroupNumber})` : ""}`
      : null,
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(" · ") : null;
}

type Timed = Pick<SlotOption, "day" | "startTime" | "endTime">;

/** Whether two slots share time on the same day. */
export const slotsOverlap = (a: Timed, b: Timed) =>
  a.day === b.day &&
  toHours(a.startTime) < toHours(b.endTime) &&
  toHours(b.startTime) < toHours(a.endTime);

/** Describes the first pair of slots that overlap on the same day, or null. */
export function findSlotClash(slots: SlotOption[]) {
  for (let i = 0; i < slots.length; i += 1) {
    for (let j = i + 1; j < slots.length; j += 1) {
      const [a, b] = [slots[i], slots[j]];
      if (slotsOverlap(a, b)) {
        return `A ${a.type.toLowerCase()} and a ${b.type.toLowerCase()} overlap on ${DAY_LABEL[a.day]}: ${formatClockRange(a.startTime, a.endTime)} and ${formatClockRange(b.startTime, b.endTime)}.`;
      }
    }
  }
  return null;
}

/** Sunday-first, matching Date#getDay(). */
const JS_DAY: Day[] = [
  "SUNDAY",
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "SATURDAY",
  "SATURDAY",
];

export function todayKey(now = new Date()): Day | null {
  const day = now.getDay();
  return day === 5 ? "FRIDAY" : JS_DAY[day];
}

/** "08:30" -> 8.5 */
export function toHours(time: string) {
  const [h, m] = time.split(":").map(Number);
  return h + m / 60;
}

/** Whole-hour range covering every session, at least 8:00-14:00. */
export function hourRange(schedule: Pick<ScheduleView, "week">) {
  const sessions = Object.values(schedule.week).flat();
  const start = Math.min(
    8,
    ...sessions.map((s) => Math.floor(toHours(s.startTime))),
  );
  const end = Math.max(
    14,
    ...sessions.map((s) => Math.ceil(toHours(s.endTime))),
  );
  return { start, end };
}

/** Stable colour slot (1-3) per course code. */
export function courseSlot(
  schedule: Pick<ScheduleView, "courses">,
  code: string,
) {
  const index = schedule.courses.findIndex((c) => c.course.code === code);
  return ((Math.max(index, 0) % 3) + 1) as 1 | 2 | 3;
}

export const SLOT_CLASS = {
  1: "bg-course-1 text-course-1-foreground",
  2: "bg-course-2 text-course-2-foreground",
  3: "bg-course-3 text-course-3-foreground",
} as const;

export const SLOT_BAR_CLASS = {
  1: "bg-course-1",
  2: "bg-course-2",
  3: "bg-course-3",
} as const;

export interface PreviewPart {
  option: OfferingOption;
  /** The chosen slots of this course; unknown or empty ids are ignored. */
  slotIds: (string | null | undefined)[];
}

/** Lays the chosen slots out as a week, in the shape the calendar grid draws. */
export function buildPreview(
  parts: PreviewPart[],
): Pick<ScheduleView, "week" | "courses"> {
  const week = Object.fromEntries(
    [...DAYS, "FRIDAY"].map((day) => [day, []]),
  ) as unknown as Record<Day, ScheduleSession[]>;
  for (const { option, slotIds } of parts) {
    for (const slot of option.slots.filter((s) => slotIds.includes(s.id))) {
      week[slot.day].push({
        courseCode: option.courseCode,
        courseName: option.courseName,
        type: slot.type,
        groupNumber: slot.groupNumber,
        day: slot.day,
        startTime: slot.startTime,
        endTime: slot.endTime,
        room: slot.room,
      });
    }
  }
  for (const day of visibleScheduleDays({ week })) {
    week[day].sort((a, b) => a.startTime.localeCompare(b.startTime));
  }
  // Every course is listed, chosen or not, so a course keeps its colour as slots are picked.
  const courses = parts.map(({ option }) => ({
    course: {
      id: option.offering,
      code: option.courseCode,
      name: option.courseName,
    },
  }));
  return { week, courses };
}

/**
 * The semester a course is recommended for, read from its code ("CSEN 501" -> 5).
 * The options endpoint does not return it, and codes follow the curriculum numbering.
 */
export function semesterOfCode(courseCode: string) {
  const match = /(\d)\d{2}\s*$/.exec(courseCode);
  return match ? Number(match[1]) : null;
}

const HOURS_KEY = {
  LECTURE: "lectureHours",
  TUTORIAL: "tutorialHours",
  LAB: "labHours",
} as const;

/**
 * How many slots of a type the course needs: one slot covers 2-3 weekly hours
 * (4-5 hours = two slots), capped at two (an entry holds two per type) and by
 * the slots actually offered.
 */
export function slotCount(option: OfferingOption, type: SlotType) {
  const offered = option.slots.filter((slot) => slot.type === type).length;
  return Math.min(Math.floor(option[HOURS_KEY[type]] / 2), 2, offered);
}

/** Whether the course is offered this season and recommended for this major and semester. */
export const isRecommended = (
  option: OfferingOption,
  major: string,
  semester: number,
) =>
  option.isInSeason &&
  option.recommendedSemester === semester &&
  option.majors.includes(major);

/** Courses matching the search text, those of `semester` first, otherwise in the given order. */
export function searchOfferings(
  options: OfferingOption[],
  search: string,
  semester: number,
) {
  const text = search.trim().toLowerCase();
  const matches = options.filter(({ courseCode, courseName }) =>
    `${courseCode} ${courseName}`.toLowerCase().includes(text),
  );
  const isInSemester = (option: OfferingOption) =>
    semesterOfCode(option.courseCode) === semester;
  return [
    ...matches.filter(isInSemester),
    ...matches.filter((option) => !isInSemester(option)),
  ];
}

/** "CSEN 501 lecture (Sun 8:30 am - 10:00 am)". */
export function describeSlot(option: OfferingOption, slot: SlotOption) {
  return `${option.courseCode} ${slot.type.toLowerCase()} (${DAY_LABEL[slot.day]} ${formatClockRange(slot.startTime, slot.endTime)})`;
}

/** Explains why `slot` of `option` can't join a schedule that has `other`. */
export function overlapMessage(
  option: OfferingOption,
  slot: SlotOption,
  other: { option: OfferingOption; slot: SlotOption },
) {
  return `The ${describeSlot(option, slot)} overlaps the ${describeSlot(other.option, other.slot)}. A student cannot attend two classes at the same time, so pick a slot that does not overlap.`;
}

/** The overlap message for the slots chosen across all parts, naming both courses, or null. */
export function partsClash(parts: PreviewPart[]) {
  const chosen = parts.flatMap(({ option, slotIds }) =>
    option.slots
      .filter((slot) => slotIds.includes(slot.id))
      .map((slot) => ({ option, slot })),
  );
  for (let i = 0; i < chosen.length; i += 1) {
    for (let j = i + 1; j < chosen.length; j += 1) {
      if (slotsOverlap(chosen[i].slot, chosen[j].slot)) {
        return overlapMessage(chosen[i].option, chosen[i].slot, chosen[j]);
      }
    }
  }
  return null;
}

/** The parts of a group schedule: each of its courses with the group's lecture. */
export function groupParts(
  group: GroupSchedule,
  options: OfferingOption[],
): PreviewPart[] {
  return options.flatMap((option) => {
    const entry = group.entries.find((e) => e.offering === option.offering);
    return entry
      ? [{ option, slotIds: [entry.lectureSlot, entry.lectureSlot2] }]
      : [];
  });
}

/** The same parts plus every tutorial and lab offered for them, which may overlap. */
export function withAllTutorialsAndLabs(parts: PreviewPart[]): PreviewPart[] {
  return parts.map(({ option, slotIds }) => ({
    option,
    slotIds: [
      ...slotIds,
      ...option.slots.filter((s) => s.type !== "LECTURE").map((s) => s.id),
    ],
  }));
}

/** The parts of a template: each of its courses with lecture, tutorial and lab. */
export function templateParts(
  template: ScheduleTemplate,
  options: OfferingOption[],
): PreviewPart[] {
  return options.flatMap((option) => {
    const entry = template.entries.find((e) => e.offering === option.offering);
    return entry
      ? [
          {
            option,
            slotIds: [
              entry.lectureSlot,
              entry.lectureSlot2,
              entry.tutorialSlot,
              entry.tutorialSlot2,
              entry.labSlot,
              entry.labSlot2,
            ],
          },
        ]
      : [];
  });
}

export function visibleScheduleDays(
  schedule: Pick<ScheduleView, "week">,
): Day[] {
  return [
    ...DAYS,
    ...(schedule.week.FRIDAY?.length ? ["FRIDAY" as const] : []),
  ];
}
