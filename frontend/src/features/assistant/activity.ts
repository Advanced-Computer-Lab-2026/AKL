import type { AssistantPage } from "./types";

/**
 * What a user has been doing in Jadwal, so No'ta can suggest quick actions:
 * how often and how lately they opened each page and asked each question.
 * Kept per user in this browser's localStorage only; a blocked storage simply
 * remembers nothing.
 */
interface Tally {
  count: number;
  lastAt: number;
}

export interface ActivityLog {
  /** Keyed by the page's `to`. */
  pages: Record<string, Tally>;
  /** Keyed by the question's normalized form; `text` is its latest wording. */
  questions: Record<string, Tally & { text: string }>;
}

/** A suggestion above No'ta's head: open a page, or ask him something again. */
export type QuickAction =
  | { kind: "open"; label: string; to: string }
  | { kind: "ask"; label: string; question: string };

const KEY_PREFIX = "jadwal.notta.activity.";
/** Questions remembered; the least asked are dropped past this. */
const MAX_QUESTIONS = 30;
const MAX_QUESTION_LENGTH = 200;
/** A question is only suggested once it has been asked this often. */
const MIN_ASKS = 2;
/** A visit counts half as much after a week, so habits drift with the term. */
const HALF_LIFE_MS = 7 * 24 * 60 * 60 * 1000;
const PAGE_ACTIONS = 2;
const ASK_ACTIONS = 2;

export const emptyActivity = (): ActivityLog => ({ pages: {}, questions: {} });

const keyFor = (userId: string) => `${KEY_PREFIX}${userId}`;

function isActivityLog(value: unknown): value is ActivityLog {
  if (typeof value !== "object" || value === null) return false;
  const log = value as Partial<ActivityLog>;
  const isRecord = (v: unknown) => typeof v === "object" && v !== null && !Array.isArray(v);
  return isRecord(log.pages) && isRecord(log.questions);
}

/** The saved text of a user's activity, or null when there is none (or storage is blocked). */
export function readActivityRaw(userId: string): string | null {
  try {
    return localStorage.getItem(keyFor(userId));
  } catch {
    return null;
  }
}

/** Saved activity text back into a log; anything unreadable is an empty log. */
export function parseActivity(raw: string | null): ActivityLog {
  try {
    const parsed: unknown = JSON.parse(raw ?? "null");
    return isActivityLog(parsed) ? parsed : emptyActivity();
  } catch {
    return emptyActivity();
  }
}

export function readActivity(userId: string): ActivityLog {
  return parseActivity(readActivityRaw(userId));
}

export function writeActivity(userId: string, log: ActivityLog) {
  try {
    localStorage.setItem(keyFor(userId), JSON.stringify(log));
  } catch {
    // Storage blocked or full: the suggestions just stay as they are.
  }
}

const isWithin = (pathname: string, to: string) =>
  pathname === to || pathname.startsWith(`${to}/`);

/** The page `pathname` belongs to: the most specific one it is on or under. */
export function pageFor(
  pathname: string,
  pages: readonly AssistantPage[],
): AssistantPage | null {
  let best: AssistantPage | null = null;
  for (const page of pages) {
    if (isWithin(pathname, page.to) && page.to.length > (best?.to.length ?? -1)) {
      best = page;
    }
  }
  return best;
}

/** The log with one more visit to `page`. */
export function withVisit(log: ActivityLog, page: AssistantPage, now: number): ActivityLog {
  const previous = log.pages[page.to];
  return {
    ...log,
    pages: {
      ...log.pages,
      [page.to]: { count: (previous?.count ?? 0) + 1, lastAt: now },
    },
  };
}

/** The same question however it is typed: case, spacing and end punctuation ignored. */
export const normalizeQuestion = (question: string) =>
  question.trim().toLowerCase().replace(/\s+/g, " ").replace(/[\s?!.]+$/, "");

/**
 * How much a page's visits or a question's asks count: they fade by half every
 * week. Ages are measured from the latest activity, not the clock: fading
 * everything by the same amount never changes the order, so this needs no "now".
 */
const score = ({ count, lastAt }: Tally, latest: number) =>
  count * 0.5 ** (Math.max(0, latest - lastAt) / HALF_LIFE_MS);

const latestOf = (tallies: readonly Tally[]) =>
  Math.max(0, ...tallies.map((t) => t.lastAt));

/** The log with one more ask of `question`, keeping its latest wording. */
export function withQuestion(log: ActivityLog, question: string, now: number): ActivityLog {
  const text = question.trim().slice(0, MAX_QUESTION_LENGTH);
  const key = normalizeQuestion(text);
  if (!key) return log;
  const previous = log.questions[key];
  const questions = {
    ...log.questions,
    [key]: { text, count: (previous?.count ?? 0) + 1, lastAt: now },
  };
  // Forget the least asked once there are too many.
  const kept = Object.entries(questions)
    .sort(([, a], [, b]) => score(b, now) - score(a, now))
    .slice(0, MAX_QUESTIONS);
  return { ...log, questions: Object.fromEntries(kept) };
}

/**
 * Up to four suggestions: the pages the user opens most (not the one they are
 * on), then the questions they ask most (asked at least twice). With no
 * history yet, the first pages of their menu stand in, so the space is never
 * empty.
 */
export function quickActionsFor(
  log: ActivityLog,
  pages: readonly AssistantPage[],
  currentPath: string,
): { actions: QuickAction[]; fromActivity: boolean } {
  const current = pageFor(currentPath, pages)?.to;
  const candidates = pages.filter((page) => page.to !== current);

  const latest = latestOf([...Object.values(log.pages), ...Object.values(log.questions)]);
  const frequent = candidates
    .filter((page) => log.pages[page.to])
    .sort((a, b) => score(log.pages[b.to], latest) - score(log.pages[a.to], latest))
    .slice(0, PAGE_ACTIONS);
  const asks: QuickAction[] = Object.values(log.questions)
    .filter((q) => q.count >= MIN_ASKS)
    .sort((a, b) => score(b, latest) - score(a, latest))
    .slice(0, ASK_ACTIONS)
    .map((q) => ({ kind: "ask", label: q.text, question: q.text }));

  const fromActivity = frequent.length > 0 || asks.length > 0;
  const opens = fromActivity ? frequent : candidates.slice(0, PAGE_ACTIONS + 1);
  return {
    actions: [
      ...opens.map((page): QuickAction => ({ kind: "open", label: page.label, to: page.to })),
      ...asks,
    ],
    fromActivity,
  };
}
