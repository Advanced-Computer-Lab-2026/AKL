import { cn } from "@/lib/utils";

interface SessionDateProps {
  startsAt: string;
  isMuted?: boolean;
}

/** A tear-off calendar leaf: month, day and weekday of a session. */
export function SessionDate({ startsAt, isMuted = false }: SessionDateProps) {
  const date = new Date(startsAt);
  return (
    <div
      aria-hidden="true"
      className={cn(
        "flex w-16 shrink-0 flex-col items-center justify-center rounded-large border border-border py-2 leading-none",
        isMuted ? "bg-muted text-muted-foreground" : "bg-background",
      )}
    >
      <span className="text-xs font-semibold tracking-wide uppercase">
        {date.toLocaleDateString("en-GB", { month: "short" })}
      </span>
      <span className="mt-1 font-heading text-2xl font-semibold tabular-nums">
        {date.getDate()}
      </span>
      <span className="mt-1 text-xs text-muted-foreground">
        {date.toLocaleDateString("en-GB", { weekday: "short" })}
      </span>
    </div>
  );
}
