import { cn } from "@/lib/utils";

import type { CreditHours } from "../types";

/** The hour limit the server enforces when the draft is marked ready; null when none is defined. */
export function creditLimit({ allowed, extra, maxHours }: CreditHours) {
  return allowed === null ? null : Math.min(maxHours, allowed + extra);
}

interface CreditHoursSummaryProps {
  /** Hours of the courses currently ticked in the editor. */
  selected: number;
  summary: CreditHours;
}

/** "x / y hours selected" with a thin progress bar. */
export function CreditHoursSummary({
  selected,
  summary,
}: CreditHoursSummaryProps) {
  const limit = creditLimit(summary);
  const isOver = limit !== null && selected > limit;

  return (
    <div aria-live="polite" className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <p
        className={cn(
          "text-sm font-semibold tabular-nums",
          isOver && "text-destructive",
        )}
      >
        {selected}
        {limit !== null && ` / ${limit}`} hours selected
      </p>
      {limit !== null && summary.extra > 0 && (
        <p className="text-xs text-muted-foreground">
          ({summary.extra} approved extra hours)
        </p>
      )}
      {summary.bachelorProject && (
        <p className="text-xs text-muted-foreground">
          Bachelor project: other courses are extra hours.
        </p>
      )}
      {limit !== null && limit > 0 && (
        <div className="h-1.5 w-24 overflow-hidden rounded-full bg-muted">
          <div
            className={cn(
              "h-full rounded-full transition-[width] motion-reduce:transition-none",
              isOver ? "bg-destructive" : "bg-primary",
            )}
            style={{ width: `${Math.min(100, (selected / limit) * 100)}%` }}
          />
        </div>
      )}
    </div>
  );
}
