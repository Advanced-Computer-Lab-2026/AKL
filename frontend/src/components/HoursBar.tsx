import { cn } from "@/lib/utils";

interface HoursBarProps {
  hours: number;
  /** The most allowed; the bar is full here and turns red above it. */
  max: number;
  /** The standard allowance: marked on the bar when below `max`, yellow above it. */
  allowed: number | null;
  /** Follows a finalized schedule, so it never shows as over. */
  isFixed?: boolean;
  /** Next to the bar, e.g. "24 of 27 h max". */
  label: string;
  /** A muted line after the label, e.g. where the allowance comes from. */
  detail?: string;
  /** Shown as a red pill when the hours are over `max`. */
  overMessage: string;
}

/**
 * Hours against their limits: the bar fills up to the most allowed, marked
 * at the allowance when more is allowed. Yellow above the allowance, red
 * above the limit, where it keeps growing with a mark at the limit. Used by
 * the graduation plan's terms and extra-hours requests.
 */
export function HoursBar({
  hours,
  max,
  allowed,
  isFixed = false,
  label,
  detail,
  overMessage,
}: HoursBarProps) {
  const isOverMax = !isFixed && hours > max;
  const isOverAllowed =
    !isFixed && !isOverMax && allowed !== null && hours > allowed;
  const allowsMore = !isFixed && allowed !== null && allowed < max;
  // Over the limit the bar keeps growing: it rescales to the hours, and a
  // mark shows where the limit is.
  const scale = Math.max(max, isFixed ? 0 : hours, 1);
  const share = Math.min(100, (hours / scale) * 100);
  const allowedMark = allowsMore ? (allowed / scale) * 100 : null;
  const maxMark = isOverMax ? (max / scale) * 100 : null;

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
        {allowedMark !== null && (
          <span
            aria-hidden="true"
            className="absolute inset-y-0 w-px bg-foreground/40"
            style={{ left: `${allowedMark}%` }}
          />
        )}
        {/* Stronger, so it shows on the red fill. */}
        {maxMark !== null && (
          <span
            aria-hidden="true"
            className="absolute inset-y-0 w-0.5 bg-card"
            style={{ left: `${maxMark}%` }}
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
        {label}
      </span>
      {detail && (
        <span className="text-sm text-muted-foreground">{detail}</span>
      )}
      {isOverMax && (
        <span className="rounded-full bg-destructive/10 px-3 py-1 text-xs font-semibold text-destructive">
          {overMessage}
        </span>
      )}
    </div>
  );
}
