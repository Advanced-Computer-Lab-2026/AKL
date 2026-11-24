import { cn } from "@/lib/utils";

import type { PlanTerm } from "../api";

/**
 * Where the term's allowance comes from: "Standard for semester 9", with
 * approved extra hours when there are any. Nothing for Summer: its 12 h is
 * already in "of 12 h max".
 */
function allowedText(term: PlanTerm, isProbation: boolean) {
  if (term.season === "SUMMER") return "";
  if (term.allowedHours === null) return "No standard allowance defined";
  if (isProbation) {
    return `Semester ${term.semester} standard, 25% less on probation`;
  }
  return term.extraHours > 0
    ? `${term.standardHours} h standard + ${term.extraHours} h approved extra`
    : `Standard for semester ${term.semester}`;
}

interface TermHoursBarProps {
  term: PlanTerm;
  /** On probation, the allowance is already 25% below the standard (Req 59). */
  isProbation: boolean;
  hours: number;
  /** The most the term may hold (see termLimits). */
  limit: number | null;
}

/**
 * The selected term's hours against its limits: the bar fills up to the most
 * the term may hold, marked at the allowance when the last year allows more.
 * Yellow above the allowance, red above the limit. The term in progress follows
 * its finalized schedule, so it never shows as over.
 */
export function TermHoursBar({
  term,
  isProbation,
  hours,
  limit,
}: TermHoursBarProps) {
  const isFixed = term.isCurrent;
  const max = limit ?? Math.max(hours, 1);
  const allowed = term.allowedHours;
  const isOverMax = !isFixed && hours > max;
  const isOverAllowed =
    !isFixed && !isOverMax && allowed !== null && hours > allowed;
  const allowsMore = !isFixed && allowed !== null && allowed < max;
  const share = Math.min(100, (hours / max) * 100);
  const limitMark = allowsMore ? (allowed / max) * 100 : null;

  const detail = [
    allowedText(term, isProbation),
    allowsMore && `up to ${max} h in the plan's last year`,
    isFixed && "from this term's finalized schedule",
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div
      className="flex flex-wrap items-center gap-x-4 gap-y-2"
      aria-live="polite"
    >
      <span className="relative block h-2 w-full max-w-72 min-w-40 flex-1 overflow-hidden rounded-full bg-border">
        <span
          className={cn(
            "block h-full rounded-full bg-primary transition-[width] motion-reduce:transition-none",
            isOverAllowed && "bg-[var(--jd-apricot-300)]",
            isOverMax && "bg-destructive",
          )}
          style={{ width: `${share}%` }}
        />
        {limitMark !== null && (
          <span
            aria-hidden="true"
            className="absolute inset-y-0 w-px bg-foreground/40"
            style={{ left: `${limitMark}%` }}
          />
        )}
      </span>
      <span
        className={cn(
          "text-sm font-semibold tabular-nums",
          isOverAllowed && "text-[var(--jd-apricot-500)]",
          isOverMax && "text-destructive",
        )}
      >
        {isFixed ? `${hours} of ${max} h` : `${hours} of ${max} h max`}
      </span>
      {detail && (
        <span className="text-sm text-muted-foreground">{detail}</span>
      )}
      {isOverMax && (
        <span className="rounded-full bg-destructive/10 px-3 py-1 text-xs font-semibold text-destructive">
          Over the {max}-hour limit. The draft can&apos;t be saved.
        </span>
      )}
    </div>
  );
}
