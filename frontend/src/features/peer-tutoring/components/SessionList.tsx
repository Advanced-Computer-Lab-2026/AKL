import type * as React from "react";

import { ListEmptyState } from "@/components/ListEmptyState";

interface SessionListProps<T> {
  sessions: readonly T[];
  empty: React.ReactNode;
  children: (session: T) => React.ReactNode;
}

/** A column of session cards, or a message when there are none. */
export function SessionList<T>({ sessions, empty, children }: SessionListProps<T>) {
  if (sessions.length === 0) {
    return <ListEmptyState size="compact" className="m-0" message={empty} />;
  }
  return <ul className="flex flex-col gap-3">{sessions.map(children)}</ul>;
}
