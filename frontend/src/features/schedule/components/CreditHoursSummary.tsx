import type { CreditHours } from "../types";

interface CreditHoursSummaryProps {
  /** Hours of the courses currently ticked in the editor. */
  selected: number;
  summary: CreditHours;
}

function Stat({
  label,
  value,
  isDanger = false,
}: {
  label: string;
  value: string;
  isDanger?: boolean;
}) {
  return (
    <div className="flex flex-col">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span
        className={`text-lg font-semibold tabular-nums ${isDanger ? "text-destructive" : ""}`}
      >
        {value}
      </span>
    </div>
  );
}

/** Selected, allowed, extra and remaining credit hours of an advising draft. */
export function CreditHoursSummary({
  selected,
  summary,
}: CreditHoursSummaryProps) {
  const { allowed, extra, pendingExtra, maxHours, probation } = summary;
  // Same limit the server enforces when the draft is marked ready.
  const limit = allowed === null ? null : Math.min(maxHours, allowed + extra);
  const remaining = limit === null ? null : limit - selected;
  const isOver = remaining !== null && remaining < 0;

  return (
    <section
      aria-label="Credit hours"
      aria-live="polite"
      className="shrink-0 rounded-xl border border-border bg-card p-4"
    >
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Stat label="Selected" value={`${selected} h`} />
        <Stat
          label="Allowed"
          value={allowed === null ? "Not defined" : `${allowed} h`}
        />
        <Stat label="Extra" value={`${extra} h`} />
        <Stat
          label="Remaining"
          value={remaining === null ? "—" : `${remaining} h`}
          isDanger={isOver}
        />
      </div>
      {isOver && (
        <p className="mt-3 text-sm text-destructive">
          The draft is {-remaining} h over its {limit} h limit. You can still
          save it, but before marking it ready, remove a course or submit an
          extra-hours request.
        </p>
      )}
      {allowed === null && (
        <p className="mt-2 text-xs text-muted-foreground">
          No credit-hour allowance is defined for semesters 1–2.
        </p>
      )}
      {pendingExtra > 0 && (
        <p className="mt-2 text-xs text-muted-foreground">
          {pendingExtra} h requested as extra hours, not counted until approved
          and settled.
        </p>
      )}
      {probation && (
        <p className="mt-2 text-xs text-muted-foreground">
          Reduced allowance (probation or GPA ≥ 3.7); extra hours are not
          available.
        </p>
      )}
    </section>
  );
}
