/**
 * No'ta's check-in: when the user says yes to "want me to check if anything
 * needs you?", he lists what's waiting for them and the next thing on their
 * calendar. It reuses the same requests the dashboards make.
 */
import { fetchRemovalRequests } from "@/features/academic-history";
import {
  fetchAdvisingStudents,
  NO_FILTERS,
} from "@/features/advising-students";
import { fetchExtraHoursRequests } from "@/features/extra-hours";
import { fetchSubmittedPlans } from "@/features/graduation-plans";
import {
  fetchMySchedule,
  nextSession,
  type ScheduleView,
  type UpcomingSession,
} from "@/features/schedule";
import { fetchSlotChangeRequests } from "@/features/slot-changes";
import {
  fetchAdvisingNeeds,
  fetchMyTerm,
  fetchNormalNeeds,
  isTeachingDay,
  type NeedsYouItem,
  type TermDates,
} from "@/features/student-dashboard";
import { fetchDirectoryStudents } from "@/features/student-directory";
import { ApiError } from "@/lib/api";
import type { Role, StudentProfile } from "@/lib/auth-types";
import { campusMapPath, parseRoomCode } from "@/lib/campusRooms";
import { formatClock } from "@/lib/dateTime";
import { COORDINATOR_EXTRA_HOURS_ROUTE } from "@/lib/navigation";
import {
  COORDINATOR_GRADUATION_PLANS_PATH,
  slotChangesPath,
} from "@/lib/routes";

import type { AssistantLink, AssistantReply } from "./types";

/** One thing waiting for the user. Students' items are single tasks, with no count. */
export interface GlanceItem {
  id: string;
  label: string;
  count?: number;
  to: string;
}

/** The one line about what's next: a class, or a deadline. */
export interface GlanceNext {
  heading: string;
  text: string;
  detail: string;
  link?: { label: string; to: string };
}

export interface Glance {
  items: GlanceItem[];
  next: GlanceNext | null;
}

/** Never more than this many items, so the reply stays short. */
export const MAX_GLANCE_ITEMS = 4;

const DAY_MS = 86_400_000;
const WEEKDAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** Whole calendar days from `now` to a stored date ("2026-12-25..."). */
export function daysUntil(stored: string, now: Date) {
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const day = Date.parse(`${stored.slice(0, 10)}T00:00:00Z`);
  return Math.round((day - today) / DAY_MS);
}

/** "Advising closes in 13 days" with its date, or null once it has passed. */
export function deadlineLine(
  what: string,
  stored: string | null | undefined,
  now: Date,
): GlanceNext | null {
  if (!stored) return null;
  const days = daysUntil(stored, now);
  if (days < 0) return null;
  const date = new Date(`${stored.slice(0, 10)}T00:00:00Z`);
  return {
    heading: "Next deadline",
    text:
      days === 0
        ? `${what} closes today`
        : days === 1
          ? `${what} closes tomorrow`
          : `${what} closes in ${days} days`,
    detail: date.toLocaleDateString("en-GB", {
      weekday: "short",
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    }),
  };
}

/** "CSEN 505 · H3" and when, with a way to find the room. */
export function classLine({ session, daysAhead, isNow, date }: UpcomingSession): GlanceNext {
  const time = formatClock(session.startTime);
  const when = isNow
    ? `Now, until ${formatClock(session.endTime)}`
    : daysAhead === 0
      ? `Today, ${time}`
      : daysAhead === 1
        ? `Tomorrow, ${time}`
        : `${WEEKDAY_SHORT[date.getDay()]}, ${time}`;
  return {
    heading: "Up next",
    text: `${session.courseCode} · ${session.room}`,
    detail: when,
    ...(parseRoomCode(session.room)
      ? { link: { label: `Find room ${session.room}`, to: campusMapPath(session.room) } }
      : {}),
  };
}

/** Busiest queues first; empty queues are left out. */
export function rankCounts(items: readonly GlanceItem[]) {
  return items
    .filter((item) => (item.count ?? 0) > 0)
    .sort((a, b) => (b.count ?? 0) - (a.count ?? 0))
    .slice(0, MAX_GLANCE_ITEMS);
}

/** A failed request shows as nothing rather than breaking the whole glance. */
const settled = <T>(promise: Promise<T>, fallback: T) =>
  promise.catch(() => fallback);

const total = (promise: Promise<{ meta: { total: number } }>) =>
  settled(promise.then((res) => res.meta.total), 0);

async function coordinatorItems(token: string): Promise<GlanceItem[]> {
  const [removals, slotChanges, extraHours, plans, students] = await Promise.all([
    total(fetchRemovalRequests(token, "?status=PENDING&page=1&limit=1")),
    total(fetchSlotChangeRequests(token, "status=PENDING&page=1&limit=1")),
    total(fetchExtraHoursRequests(token, "decision=PENDING&page=1&limit=1")),
    total(fetchSubmittedPlans(token, "status=SUBMITTED&page=1&limit=1")),
    settled(fetchDirectoryStudents(token), []),
  ]);
  const unassigned = students.filter(
    (s) =>
      s.studentProfile?.studentType === "ADVISING" &&
      !s.studentProfile?.assignedAdvisor,
  ).length;
  return rankCounts([
    {
      id: "unassigned",
      label: unassigned === 1 ? "unassigned student" : "unassigned students",
      count: unassigned,
      to: "/coordinator/students?studentType=ADVISING&assignedAdvisor=__UNASSIGNED__",
    },
    {
      id: "removals",
      label: removals === 1 ? "course removal" : "course removals",
      count: removals,
      to: "/coordinator/removal-requests?status=PENDING",
    },
    {
      id: "slot-changes",
      label: slotChanges === 1 ? "slot change" : "slot changes",
      count: slotChanges,
      to: `${slotChangesPath("COORDINATOR")}?status=PENDING`,
    },
    {
      id: "extra-hours",
      label: extraHours === 1 ? "extra-hours request" : "extra-hours requests",
      count: extraHours,
      to: `${COORDINATOR_EXTRA_HOURS_ROUTE}?decision=PENDING`,
    },
    {
      id: "plans",
      label: plans === 1 ? "graduation plan" : "graduation plans",
      count: plans,
      to: `${COORDINATOR_GRADUATION_PLANS_PATH}?status=SUBMITTED`,
    },
  ]);
}

async function advisorItems(token: string): Promise<GlanceItem[]> {
  const [students, slotChanges] = await Promise.all([
    settled(
      fetchAdvisingStudents(token, {
        filters: { ...NO_FILTERS, advisor: ["me"] },
        page: 1,
        pageSize: 50,
      }).then((res) => res.items),
      [],
    ),
    total(fetchSlotChangeRequests(token, "status=PENDING&page=1&limit=1")),
  ]);
  const unfinalized = students.filter((s) => s.workflowStatus !== "PROCESSED").length;
  return rankCounts([
    {
      id: "unfinalized",
      label: unfinalized === 1 ? "unfinalized schedule" : "unfinalized schedules",
      count: unfinalized,
      to: "/advisor/students?advisor=me",
    },
    {
      id: "slot-changes",
      label: slotChanges === 1 ? "slot change" : "slot changes",
      count: slotChanges,
      to: `${slotChangesPath("ADVISOR")}?status=PENDING`,
    },
  ]);
}

async function studentItems(
  token: string,
  studentType: StudentProfile["studentType"] | undefined,
): Promise<GlanceItem[]> {
  const needs = await settled<{ items: NeedsYouItem[] }>(
    studentType === "ADVISING"
      ? fetchAdvisingNeeds(token)
      : fetchNormalNeeds(token),
    { items: [] },
  );
  return needs.items.slice(0, MAX_GLANCE_ITEMS).map((item) => ({
    id: item.id,
    label: item.title,
    to: item.href,
  }));
}

/** "No schedule yet" is an answer, not an error. */
async function scheduleIfAny(token: string): Promise<ScheduleView | null> {
  try {
    return await fetchMySchedule(token);
  } catch (error) {
    if (error instanceof ApiError && error.code === "SCHEDULE_NOT_FOUND") {
      return null;
    }
    throw error;
  }
}

/** A student's next class in teaching weeks, or their next deadline. */
export function studentNext(
  term: TermDates | null,
  schedule: ScheduleView | null,
  studentType: StudentProfile["studentType"] | undefined,
  now: Date,
): GlanceNext | null {
  const upcoming = schedule ? nextSession(schedule.week, now) : null;
  if (
    upcoming &&
    term &&
    isTeachingDay(term.teachingStart, term.teachingEnd, upcoming.date)
  ) {
    return classLine(upcoming);
  }
  return studentType === "ADVISING"
    ? deadlineLine("Advising", term?.advisingDeadline, now)
    : deadlineLine("Swapping", term?.swapDeadline, now);
}

/** Everything the glance shows for one role. Admins only get the deadline. */
export async function loadGlance(
  token: string,
  role: Role,
  studentType: StudentProfile["studentType"] | undefined,
  now: Date = new Date(),
): Promise<Glance> {
  const term = settled(fetchMyTerm(token), null);

  if (role === "STUDENT") {
    const [items, termDates, schedule] = await Promise.all([
      studentItems(token, studentType),
      term,
      settled(scheduleIfAny(token), null),
    ]);
    return { items, next: studentNext(termDates, schedule, studentType, now) };
  }

  const [items, termDates] = await Promise.all([
    role === "COORDINATOR"
      ? coordinatorItems(token)
      : role === "ADVISOR"
        ? advisorItems(token)
        : Promise.resolve([]),
    term,
  ]);
  return { items, next: deadlineLine("Advising", termDates?.advisingDeadline, now) };
}

/** The question No'ta asks; it's also added under his greeting. */
export const CHECK_IN_QUESTION = "Want me to check if anything needs you?";

/** No'ta asking, with Yes / No thanks under it. */
export const checkInReply = (text = CHECK_IN_QUESTION): AssistantReply => ({
  text,
  mood: "ok",
  activity: "check-in",
});

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** No'ta's answer: what's waiting, the next class or deadline, and links to each. */
export function glanceReply(glance: Glance): AssistantReply {
  const { items, next } = glance;
  const parts: string[] = [];

  if (items.length === 0) {
    parts.push("Nothing needs you right now.");
  } else {
    parts.push(items.length === 1 ? "One thing needs you:" : "Here's what needs you:");
    parts.push(
      items
        .map((item) =>
          item.count !== undefined
            ? `- **${item.count}** ${item.label}`
            : `- ${item.label}`,
        )
        .join("\n"),
    );
  }

  if (next?.heading === "Up next") {
    parts.push(`Your next class is **${next.text}**: ${next.detail}.`);
  } else if (next) {
    parts.push(`${next.text} (${next.detail}).`);
  }

  const links: AssistantLink[] = items.map((item) => ({
    label: capitalize(item.label),
    to: item.to,
  }));
  if (next?.link) links.push(next.link);

  return {
    text: parts.join("\n\n"),
    mood: "ok",
    ...(links.length > 0 ? { links: links.slice(0, MAX_GLANCE_ITEMS + 1) } : {}),
  };
}
