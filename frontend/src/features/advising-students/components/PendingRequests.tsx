import { formatEnumLabel } from "../labels";

interface PendingRequestsProps {
  types: readonly string[];
}

/** The request types a student has pending, or "None". */
export function PendingRequests({ types }: PendingRequestsProps) {
  if (types.length === 0) {
    return <span className="text-muted-foreground">None</span>;
  }
  return (
    <span className="flex flex-wrap gap-1.5">
      {types.map((type) => (
        <span
          key={type}
          className="rounded-full bg-pill px-2.5 py-0.5 text-sm font-semibold whitespace-nowrap text-pill-foreground"
        >
          {formatEnumLabel(type)}
        </span>
      ))}
    </span>
  );
}
