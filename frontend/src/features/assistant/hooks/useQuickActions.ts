import * as React from "react";

import {
  emptyActivity,
  pageFor,
  parseActivity,
  quickActionsFor,
  readActivity,
  readActivityRaw,
  withQuestion,
  withVisit,
  writeActivity,
  type ActivityLog,
} from "../activity";
import type { AssistantPage } from "../types";

/*
 * The saved activity is an external store: React reads it with
 * useSyncExternalStore, and every save tells the subscribers. Other tabs'
 * saves arrive through the "storage" event.
 */
const EMPTY = emptyActivity();
const listeners = new Set<() => void>();
let cached: { userId: string; raw: string | null; log: ActivityLog } | null = null;

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

/** The same object until the saved text changes, as useSyncExternalStore needs. */
function snapshot(userId: string | undefined): ActivityLog {
  if (!userId) return EMPTY;
  const raw = readActivityRaw(userId);
  if (cached?.userId !== userId || cached.raw !== raw) {
    cached = { userId, raw, log: parseActivity(raw) };
  }
  return cached.log;
}

function save(userId: string, change: (log: ActivityLog) => ActivityLog) {
  writeActivity(userId, change(readActivity(userId)));
  listeners.forEach((listener) => listener());
}

/**
 * Remembers which pages the user opens and what they ask No'ta, and turns that
 * into the quick actions above his head.
 *
 * @param pages - The user's pages; keep the array stable (memoize it), as a
 *   new one counts as a change.
 */
export function useQuickActions(
  userId: string | undefined,
  pages: readonly AssistantPage[],
  pathname: string,
) {
  const log = React.useSyncExternalStore(
    subscribe,
    () => snapshot(userId),
    () => EMPTY,
  );
  const lastVisit = React.useRef<string | null>(null);

  // One visit per page shown, also when effects run twice in development.
  React.useEffect(() => {
    const visitKey = `${userId}:${pathname}`;
    if (!userId || lastVisit.current === visitKey) return;
    lastVisit.current = visitKey;
    const page = pageFor(pathname, pages);
    if (page) save(userId, (current) => withVisit(current, page, Date.now()));
  }, [userId, pathname, pages]);

  const recordQuestion = React.useCallback(
    (question: string) => {
      if (userId) save(userId, (current) => withQuestion(current, question, Date.now()));
    },
    [userId],
  );

  const quickActions = React.useMemo(
    () => quickActionsFor(log, pages, pathname),
    [log, pages, pathname],
  );

  return { ...quickActions, recordQuestion };
}
