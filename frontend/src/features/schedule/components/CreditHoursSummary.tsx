import { ProgressBar } from "@/components/ProgressBar";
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
  /** The ticked courses by kind; used with a bachelor project, which limits them instead of hours. */
  courseCounts?: { core: number; humanities: number };
}

/** "1 / 2 core courses" in red once over the limit. */
function CourseCount({
  count,
  max,
  label,
}: {
  count: number;
  max: number;
  label: string;
}) {
  return (
    <p
      className={cn(
        "text-sm font-semibold tabular-nums",
        count > max && "text-destructive",
      )}
    >
      {count} / {max} {label} selected
    </p>
  );
}

/** "x / y hours selected" with a thin progress bar. */
export function CreditHoursSummary({
  selected,
  summary,
  courseCounts,
}: CreditHoursSummaryProps) {
  const project = summary.bachelorProject;
  // With a bachelor project the limit is on the number of courses, not on hours.
  if (project && courseCounts) {
    return (
      <div
        aria-live="polite"
        className="flex flex-wrap items-center gap-x-4 gap-y-1"
      >
        <CourseCount
          count={courseCounts.core}
          max={project.maxCore}
          label="core courses"
        />
        <CourseCount
          count={courseCounts.humanities}
          max={project.maxHumanities}
          label="humanities"
        />
        <p className="text-sm text-muted-foreground tabular-nums">
          {selected} credit hours in total
        </p>
        <p className="text-xs text-muted-foreground">
          Bachelor project: other courses are extra hours.
        </p>
      </div>
    );
  }
  const limit = creditLimit(summary);
  const isOver = limit !== null && selected > limit;

  return (
    <div
      aria-live="polite"
      className="flex flex-wrap items-center gap-x-3 gap-y-1"
    >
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
        <ProgressBar
          value={selected}
          max={limit}
          label="Credit hours selected"
          isOver={isOver}
          className="w-24"
        />
      )}
    </div>
  );
}
