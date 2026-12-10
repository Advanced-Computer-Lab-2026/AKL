import type { NewSessionInput, SessionDetail, SessionInput, SessionMode } from "./types";

export interface SessionDraft {
  offerId: string;
  title: string;
  description: string;
  date: string;
  time: string;
  durationMinutes: string;
  mode: SessionMode;
  location: string;
  capacity: string;
}

export type SessionDraftErrors = Partial<Record<keyof SessionDraft | "startsAt", string>>;

/** Start times every 15 minutes from 8:00 am to 9:45 pm, as "HH:mm". */
export const START_TIMES = Array.from({ length: 56 }, (_, index) => {
  const minutes = 8 * 60 + index * 15;
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
});

export const DURATIONS = [30, 45, 60, 75, 90, 120, 150, 180, 240] as const;

const pad = (n: number) => String(n).padStart(2, "0");

/** Tomorrow at 4 pm, 90 minutes, on campus, 10 seats. */
export function emptyDraft(offerId = ""): SessionDraft {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  return {
    offerId,
    title: "",
    description: "",
    date: `${tomorrow.getFullYear()}-${pad(tomorrow.getMonth() + 1)}-${pad(tomorrow.getDate())}`,
    time: "16:00",
    durationMinutes: "90",
    mode: "IN_PERSON",
    location: "",
    capacity: "10",
  };
}

export function draftFromSession(session: SessionDetail): SessionDraft {
  return {
    ...emptyDraft(session.offerId),
    title: session.title,
    description: session.description,
    mode: session.mode,
    location: session.location ?? "",
    capacity: String(session.capacity),
  };
}

/** The local date and time as a moment, or null when either is missing. */
export function startOf(draft: SessionDraft) {
  if (!draft.date || !draft.time) return null;
  const moment = new Date(`${draft.date}T${draft.time}:00`);
  return Number.isNaN(moment.getTime()) ? null : moment;
}

/** The same rules the server applies, checked first so mistakes show next to their field. */
export function validateDraft(draft: SessionDraft, isNew: boolean): SessionDraftErrors {
  const errors: SessionDraftErrors = {};
  if (isNew && !draft.offerId) errors.offerId = "Choose the course.";
  if (draft.title.trim().length < 3) errors.title = "Give the session a title (at least 3 characters).";
  if (isNew) {
    const start = startOf(draft);
    if (!start) errors.date = "Choose a date.";
    else if (start <= new Date()) errors.date = "Choose a time in the future.";
  }
  const location = draft.location.trim();
  if (draft.mode === "ONLINE" && !/^https:\/\/\S+$/i.test(location)) {
    errors.location = "Paste a meeting link that starts with https://";
  } else if (location.length < 2) {
    errors.location = "Say which room the session is in, e.g. C7.203.";
  }
  const capacity = Number(draft.capacity);
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > 50) {
    errors.capacity = "Choose between 1 and 50 seats.";
  }
  return errors;
}

export function toDetails(draft: SessionDraft): SessionInput {
  return {
    title: draft.title.trim(),
    description: draft.description.trim(),
    mode: draft.mode,
    location: draft.location.trim(),
    capacity: Number(draft.capacity),
  };
}

export function toNewSession(draft: SessionDraft): NewSessionInput {
  return {
    ...toDetails(draft),
    offerId: draft.offerId,
    startsAt: (startOf(draft) as Date).toISOString(),
    durationMinutes: Number(draft.durationMinutes),
  };
}
