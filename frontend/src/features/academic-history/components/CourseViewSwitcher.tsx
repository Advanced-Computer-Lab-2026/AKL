import type * as React from "react";

import { cn } from "@/lib/utils";

export interface CourseView<Id extends string> {
  id: Id;
  label: string;
  count: number;
}

interface CourseViewSwitcherProps<Id extends string> {
  views: readonly CourseView<Id>[];
  selected: Id;
  onSelect: (id: Id) => void;
  /** Prefix for the tab and panel ids, so the panel can point back at its tab. */
  idPrefix: string;
  /** The word before the buttons; "Courses" by default. */
  label?: string;
}

/**
 * "Courses: [Completed] [Current] [Remaining]": buttons that switch which
 * list shows, built as tabs (arrow keys move between them, Home/End jump).
 */
export function CourseViewSwitcher<Id extends string>({
  views,
  selected,
  onSelect,
  idPrefix,
  label = "Courses",
}: CourseViewSwitcherProps<Id>) {
  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const index = views.findIndex((view) => view.id === selected);
    const last = views.length - 1;
    const next =
      event.key === "ArrowRight"
        ? index === last
          ? 0
          : index + 1
        : event.key === "ArrowLeft"
          ? index === 0
            ? last
            : index - 1
          : event.key === "Home"
            ? 0
            : event.key === "End"
              ? last
              : null;
    if (next === null) return;

    event.preventDefault();
    onSelect(views[next].id);
    document.getElementById(`${idPrefix}-tab-${views[next].id}`)?.focus();
  };

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      <span id={`${idPrefix}-label`} className="text-sm font-semibold">
        {label}:
      </span>
      <div
        role="tablist"
        aria-labelledby={`${idPrefix}-label`}
        onKeyDown={handleKeyDown}
        className="flex flex-wrap gap-2"
      >
        {views.map((view) => {
          const isSelected = view.id === selected;
          return (
            <button
              key={view.id}
              type="button"
              role="tab"
              id={`${idPrefix}-tab-${view.id}`}
              aria-selected={isSelected}
              aria-controls={`${idPrefix}-panel`}
              tabIndex={isSelected ? 0 : -1}
              onClick={() => onSelect(view.id)}
              className={cn(
                "inline-flex h-10 items-center gap-2 rounded-lg border px-4 text-sm font-semibold transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                isSelected
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card hover:bg-muted",
              )}
            >
              {view.label}
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 text-xs tabular-nums",
                  isSelected
                    ? "bg-primary-foreground/20"
                    : "bg-muted text-muted-foreground",
                )}
              >
                {view.count}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
