import { formatDate, formatTime } from "@/lib/dateTime";

import type { PartnershipStatus, PeerStudent, SessionMode, SessionPhase } from "./types";

type PillTone = "default" | "active" | "muted" | "on" | "off";

export const MODE_LABEL: Record<SessionMode, string> = {
  IN_PERSON: "On campus",
  ONLINE: "Online",
};

export const PHASE_LABEL: Record<SessionPhase, string> = {
  UPCOMING: "Upcoming",
  LIVE: "Happening now",
  ENDED: "Ended",
  CANCELLED: "Cancelled",
};

export const PHASE_TONE: Record<SessionPhase, PillTone> = {
  UPCOMING: "default",
  LIVE: "active",
  ENDED: "muted",
  CANCELLED: "off",
};

export const PARTNER_STATUS_LABEL: Record<PartnershipStatus, string> = {
  PENDING: "Waiting for an answer",
  ACCEPTED: "Partners",
  DECLINED: "Declined",
  CANCELLED: "Cancelled",
  ENDED: "Ended",
};

export const PARTNER_STATUS_TONE: Record<PartnershipStatus, PillTone> = {
  PENDING: "default",
  ACCEPTED: "on",
  DECLINED: "off",
  CANCELLED: "muted",
  ENDED: "muted",
};

/** "CS · Semester 7" */
export function studentLine(student: Pick<PeerStudent, "major" | "semester">) {
  return [student.major, student.semester ? `Semester ${student.semester}` : null]
    .filter(Boolean)
    .join(" · ");
}

/** "Sat 20 Dec 2026" */
export function sessionDay(startsAt: string) {
  const weekday = new Date(startsAt).toLocaleDateString("en-GB", { weekday: "short" });
  return `${weekday} ${formatDate(startsAt)}`;
}

/** "4:00 pm - 5:30 pm" */
export function sessionTimes(startsAt: string, endsAt: string) {
  return `${formatTime(startsAt)} - ${formatTime(endsAt)}`;
}

/** "1 h 30 min", "45 min" */
export function durationLabel(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (!hours) return `${rest} min`;
  return rest ? `${hours} h ${rest} min` : `${hours} h`;
}

/** "1 review", "4 reviews" */
export function plural(count: number, one: string, many = `${one}s`) {
  return `${count} ${count === 1 ? one : many}`;
}

/** Online sessions' links are opened in a new tab; rooms go to the campus map. */
export function isLink(location: string) {
  return /^https:\/\//i.test(location);
}
