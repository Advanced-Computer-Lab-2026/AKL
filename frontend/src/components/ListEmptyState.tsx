import type * as React from "react";

interface ListEmptyStateProps {
  /** What happened and, where useful, what to do. */
  message: string;
  /** Actions, e.g. a "Clear filters" button. */
  children?: React.ReactNode;
}

/** Shown inside a ListPanel when there is nothing to list. */
export function ListEmptyState({ message, children }: ListEmptyStateProps) {
  return (
    <div className="flex flex-col items-start gap-3 px-5 pb-6">
      <p className="text-base text-muted-foreground">{message}</p>
      {children}
    </div>
  );
}
