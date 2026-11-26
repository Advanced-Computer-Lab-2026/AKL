import * as React from "react";
import { CircleAlert, Plus, X } from "lucide-react";

import { cn } from "@/lib/utils";

import type { PlanTermRef } from "../api";
import { termKey, termName } from "../planRules";

const SEASON_LABEL = {
  WINTER: "Winter",
  SPRING: "Spring",
  SUMMER: "Summer",
} as const;

/** Where a term's hours stand against its limits. */
type HoursState = "ok" | "overAllowed" | "overMax";

/** What the timeline needs of a term: where it falls and whether it is the one in progress. */
export type TimelineTermRef = PlanTermRef & { isCurrent: boolean };

export interface TimelineTerm {
  term: TimelineTermRef;
  isIncluded: boolean;
  hours: number;
  count: number;
  state: HoursState;
  /** A Summer that can be added here (the term before it is in the plan). */
  canAddSummer: boolean;
  /** It can be taken out of the plan: an added Summer, or the last added term. */
  isRemovable: boolean;
  /** It comes after semester 10 and the Summer right after it, so planning a course here delays graduation. */
  isDelay: boolean;
}

interface TermTimelineProps {
  items: readonly TimelineTerm[];
  selectedKey: string;
  onSelect: (key: string) => void;
  canEdit: boolean;
  onAddSummer: (academicYear: string) => void;
  onRemove: (term: PlanTermRef) => void;
  /** The next term that can be added after the plan's last one; null when none or read-only. */
  nextTerm: PlanTermRef | null;
  onAddTerm: () => void;
}

/** Each season keeps its own column, so every year's Winter, Spring and Summer line up. */
const SEASON_COLUMN = {
  WINTER: "col-start-1",
  SPRING: "col-start-2",
  SUMMER: "col-start-3",
} as const;

const DASHED_BUTTON =
  "inline-flex min-h-12 items-center gap-1.5 rounded-lg border border-dashed border-border px-3 text-sm text-muted-foreground transition-colors outline-none hover:border-primary hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50";

/** One term: its season, hours and course count; pressed when it's the term shown below. */
function TermChip({
  item,
  isSelected,
  onSelect,
  hasRemove,
}: {
  item: TimelineTerm;
  isSelected: boolean;
  onSelect: () => void;
  hasRemove: boolean;
}) {
  const { term, hours, count, state, isDelay } = item;
  const courses = `${count} ${count === 1 ? "course" : "courses"}`;
  return (
    <button
      type="button"
      aria-pressed={isSelected}
      aria-label={`${termName(term)}${term.isCurrent ? " (current)" : ""}${isDelay ? " (delay, after semester 10 and its Summer)" : ""}: ${hours} hours, ${courses}${state === "overMax" ? ", over its limit" : ""}`}
      onClick={onSelect}
      className={cn(
        "inline-flex min-h-12 min-w-0 flex-1 flex-col items-start justify-center gap-0.5 border px-2 py-1.5 sm:px-3 text-left transition-colors outline-none focus-visible:z-10 focus-visible:ring-3 focus-visible:ring-ring/50",
        hasRemove ? "rounded-l-lg" : "rounded-lg",
        isSelected
          ? "border-primary bg-primary text-primary-foreground"
          : isDelay
            ? "border-[var(--jd-apricot-300)] bg-[var(--jd-apricot-50)] hover:bg-[var(--jd-apricot-100)] dark:border-[var(--jd-apricot-700)] dark:bg-[var(--jd-apricot-900)]/40 dark:hover:bg-[var(--jd-apricot-900)]/60"
            : "border-border bg-card hover:bg-muted",
      )}
    >
      <span className="flex flex-wrap items-center gap-x-1 text-sm font-semibold sm:flex-nowrap sm:whitespace-nowrap">
        {SEASON_LABEL[term.season]}
        {term.isCurrent && (
          <span
            className={cn(
              "rounded-full px-1.5 text-[11px] leading-4 font-semibold",
              isSelected
                ? "bg-primary-foreground/20"
                : "bg-muted text-muted-foreground",
            )}
          >
            current
          </span>
        )}
        {isDelay && (
          <span
            className={cn(
              "rounded-full px-1.5 text-[11px] leading-4 font-semibold",
              isSelected
                ? "bg-primary-foreground/20"
                : "bg-[var(--jd-apricot-100)] text-[var(--jd-apricot-800)] dark:bg-[var(--jd-apricot-800)] dark:text-[var(--jd-apricot-100)]",
            )}
          >
            delay
          </span>
        )}
      </span>
      <span
        className={cn(
          "flex items-center gap-1 text-xs tabular-nums",
          isSelected ? "text-primary-foreground/85" : "text-muted-foreground",
          !isSelected &&
            state === "overAllowed" &&
            "text-[var(--jd-apricot-500)]",
          !isSelected &&
            state === "overMax" &&
            "font-semibold text-destructive",
        )}
      >
        {state === "overMax" && (
          <CircleAlert aria-hidden="true" className="size-3" />
        )}
        {hours} h · {courses}
      </span>
    </button>
  );
}

/**
 * The plan's terms, one row per academic year. Every Winter and Spring up to
 * semester 10 is always there; a Summer is added or removed per year; more
 * terms can be added after the last one. Choosing a term shows its courses.
 */
export function TermTimeline({
  items,
  selectedKey,
  onSelect,
  canEdit,
  onAddSummer,
  onRemove,
  nextTerm,
  onAddTerm,
}: TermTimelineProps) {
  const years = [...new Set(items.map((item) => item.term.academicYear))];
  const rows = years
    .map((year) => ({
      year,
      items: items.filter(
        (item) =>
          item.term.academicYear === year &&
          (item.isIncluded || (canEdit && item.canAddSummer)),
      ),
    }))
    .filter((row) => row.items.some((item) => item.isIncluded));
  // Once a delay term is added, the note goes right above the first year that
  // is all a delay (after semester 10 and its Summer).
  const firstDelayRow = rows.findIndex((row) =>
    row.items.filter((item) => item.isIncluded).every((item) => item.isDelay),
  );
  const delayNote = (
    <p className="text-sm text-muted-foreground sm:pl-28">
      Terms marked{" "}
      <span className="rounded-full bg-[var(--jd-apricot-100)] px-1.5 text-[11px] leading-4 font-semibold text-[var(--jd-apricot-800)] dark:bg-[var(--jd-apricot-800)] dark:text-[var(--jd-apricot-100)]">
        delay
      </span>{" "}
      come after semester 10 and its Summer, so courses there push graduation
      later.
    </p>
  );

  return (
    <div className="flex flex-col gap-2.5">
      {rows.map((row, rowIndex) => (
        <React.Fragment key={row.year}>
          {rowIndex === firstDelayRow && delayNote}
          <div
            role="group"
            aria-label={`Academic year ${row.year}`}
            className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-4"
          >
            <span className="w-24 shrink-0 text-sm font-semibold text-muted-foreground tabular-nums">
              {row.year.replace("-", "-")}
            </span>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-[repeat(3,9.5rem)]">
              {row.items.map((item) => {
                const key = termKey(item.term);
                const column = SEASON_COLUMN[item.term.season];
                if (!item.isIncluded) {
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => onAddSummer(item.term.academicYear)}
                      className={cn(DASHED_BUTTON, column)}
                    >
                      <Plus aria-hidden="true" className="size-4" />
                      Summer
                      <span className="sr-only"> {item.term.academicYear}</span>
                    </button>
                  );
                }
                const hasRemove = canEdit && item.isRemovable;
                return (
                  <div key={key} className={cn("flex", column)}>
                    <TermChip
                      item={item}
                      isSelected={key === selectedKey}
                      onSelect={() => onSelect(key)}
                      hasRemove={hasRemove}
                    />
                    {hasRemove && (
                      <button
                        type="button"
                        onClick={() => onRemove(item.term)}
                        aria-label={`Remove ${termName(item.term)} from the plan`}
                        title={`Remove ${termName(item.term)}`}
                        className="grid w-7 shrink-0 place-items-center rounded-r-lg sm:w-8 border border-l-0 border-border bg-card text-muted-foreground transition-colors outline-none hover:bg-destructive/10 hover:text-destructive focus-visible:ring-3 focus-visible:ring-ring/50"
                      >
                        <X aria-hidden="true" className="size-4" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </React.Fragment>
      ))}
      {canEdit && nextTerm && (
        <div className="sm:pl-28">
          <button type="button" onClick={onAddTerm} className={DASHED_BUTTON}>
            <Plus aria-hidden="true" className="size-4" />
            Add {termName(nextTerm)}
          </button>
        </div>
      )}
    </div>
  );
}
