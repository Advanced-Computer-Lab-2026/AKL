import { formatFullDateTime, formatRelativeTime } from "../labels";

interface LastUpdatedProps {
  /** ISO date, or null when the student has no schedule this term. */
  iso: string | null;
}

/** Relative time ("2 days ago"), with the exact date on hover and in the markup. */
export function LastUpdated({ iso }: LastUpdatedProps) {
  if (!iso) {
    return (
      <span className="text-muted-foreground">
        <span aria-hidden="true">—</span>
        <span className="sr-only">Not updated this term</span>
      </span>
    );
  }
  return (
    <time
      dateTime={iso}
      title={formatFullDateTime(iso)}
      className="whitespace-nowrap"
    >
      {formatRelativeTime(iso)}
    </time>
  );
}
