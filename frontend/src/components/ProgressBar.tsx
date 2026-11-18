import { cn } from "@/lib/utils";

interface ProgressBarProps {
  value: number;
  max: number;
  /** What the bar measures, for screen readers: "Courses completed". */
  label: string;
  /** Turns the fill red, e.g. hours over the limit. */
  isOver?: boolean;
  /** Sizes and colours the track: a width, a height, or a background that stands out from its surface. */
  className?: string;
}

/** A thin progress bar: a track with a fill that grows from the left. */
export function ProgressBar({
  value,
  max,
  label,
  isOver = false,
  className,
}: ProgressBarProps) {
  const percent = max > 0 ? Math.min(100, (value / max) * 100) : 0;

  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={Math.min(value, max)}
      className={cn("h-1.5 overflow-hidden rounded-full bg-muted", className)}
    >
      <div
        className={cn(
          "h-full rounded-full transition-[width] motion-reduce:transition-none",
          isOver ? "bg-destructive" : "bg-primary",
        )}
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}
