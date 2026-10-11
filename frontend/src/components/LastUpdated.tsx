import { formatFullDateTime, formatRelativeTime } from "@/lib/relativeTime";
import { cn } from "@/lib/utils";

interface LastUpdatedProps {
  /** ISO date, or null when the student has no schedule this term. */
  iso: string | null;
  className?: string;
}

/** Relative time ("2 days ago"), with the exact date on hover and in the markup. */
export function LastUpdated({ iso, className }: LastUpdatedProps) {
  if (!iso) {
    return (
      <span className={cn("text-muted-foreground", className)}>
        <span aria-hidden="true">—</span>
        <span className="sr-only">Not updated this term</span>
      </span>
    );
  }
  return (
    <time
      dateTime={iso}
      title={formatFullDateTime(iso)}
      className={cn("whitespace-nowrap", className)}
    >
      {formatRelativeTime(iso)}
    </time>
  );
}
