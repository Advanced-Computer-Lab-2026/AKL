import * as React from "react";

import { ListEmptyState } from "@/components/ListEmptyState";
import { cn } from "@/lib/utils";

import type { Conversation } from "../types";

interface ConversationListProps {
  rows: Conversation[];
  activeId: string | undefined;
  onSelect: (id: string) => void;
}

/** The user's chats, most recent first, with unread counts. */
export function ConversationList({
  rows,
  activeId,
  onSelect,
}: ConversationListProps) {
  const [query, setQuery] = React.useState("");
  if (rows.length === 0) {
    return (
      <ListEmptyState
        size="compact"
        message="No chats yet. Your advisor and your tutoring sessions will show up here."
      />
    );
  }

  const needle = query.trim().toLowerCase();
  const shown = needle
    ? rows.filter((row) => row.title.toLowerCase().includes(needle))
    : rows;

  return (
    <>
      <input
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search chats"
        aria-label="Search chats by name"
        className="m-3 rounded-control border border-border bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
      />
      {shown.length === 0 && (
        <ListEmptyState size="compact" message="No chats match." />
      )}
      <ul className="flex min-h-0 flex-col overflow-y-auto">
        {shown.map((row) => (
          <li key={row.id}>
            <button
              type="button"
              aria-current={row.id === activeId ? "true" : undefined}
              onClick={() => onSelect(row.id)}
              className={cn(
                "flex w-full cursor-pointer flex-col gap-0.5 border-l-4 px-4 py-3 text-left outline-none hover:bg-muted focus-visible:bg-muted",
                row.id === activeId
                  ? "border-primary bg-muted"
                  : "border-transparent",
              )}
            >
              <span className="flex items-center justify-between gap-2">
                <span className="truncate font-semibold">{row.title}</span>
                {row.unread > 0 && (
                  <span
                    aria-label={`${row.unread} unread`}
                    className="min-w-5 rounded-pill bg-primary px-1.5 text-center text-xs font-semibold tabular-nums text-primary-foreground"
                  >
                    {row.unread}
                  </span>
                )}
              </span>
              <span className="text-xs text-muted-foreground">
                {row.subtitle}
              </span>
              {row.lastMessagePreview && (
                <span className="truncate text-sm text-muted-foreground">
                  {row.lastMessagePreview}
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
