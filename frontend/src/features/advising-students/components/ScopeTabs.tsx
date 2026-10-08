import * as React from "react";

import { cn } from "@/lib/utils";

import type { AdvisingScope } from "../api";
import { SCOPE_STYLES } from "../scopeStyles";

interface ScopeTabsProps {
  scope: AdvisingScope;
  counts: { mine: number; others: number } | null;
  onChange: (scope: AdvisingScope) => void;
  /** id prefix used to connect each tab to the list panel */
  idPrefix: string;
}

const ORDER: AdvisingScope[] = ["mine", "others"];

/** Two tabs that switch the list between the advisor's own students and everyone else. */
export function ScopeTabs({
  scope,
  counts,
  onChange,
  idPrefix,
}: ScopeTabsProps) {
  const tabRefs = React.useRef<Record<AdvisingScope, HTMLButtonElement | null>>(
    {
      mine: null,
      others: null,
    },
  );

  // Arrow keys move between tabs (the ARIA tabs pattern).
  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const next = scope === "mine" ? "others" : "mine";
    onChange(next);
    tabRefs.current[next]?.focus();
  };

  return (
    <div
      role="tablist"
      aria-label="Which advising students to show"
      onKeyDown={handleKeyDown}
      className="flex flex-wrap gap-2"
    >
      {ORDER.map((value) => {
        const isSelected = value === scope;
        const style = SCOPE_STYLES[value];
        const count = counts?.[value];

        return (
          <button
            key={value}
            ref={(element) => {
              tabRefs.current[value] = element;
            }}
            id={`${idPrefix}-tab-${value}`}
            type="button"
            role="tab"
            aria-selected={isSelected}
            aria-controls={`${idPrefix}-panel`}
            tabIndex={isSelected ? 0 : -1}
            onClick={() => onChange(value)}
            className={cn(
              "inline-flex items-center gap-2.5 rounded-xl border-2 px-4 py-2.5 text-base font-semibold transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/60 motion-reduce:transition-none",
              isSelected
                ? style.active
                : "border-border bg-card text-foreground hover:bg-muted",
            )}
          >
            {!isSelected && (
              <span
                aria-hidden="true"
                className={cn("size-2.5 rounded-full", style.dot)}
              />
            )}
            {style.label}
            <span
              className={cn(
                "min-w-7 rounded-full px-2 py-0.5 text-center text-sm tabular-nums",
                isSelected ? "bg-background/20" : "bg-muted",
              )}
            >
              {count ?? "–"}
              <span className="sr-only"> students</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
