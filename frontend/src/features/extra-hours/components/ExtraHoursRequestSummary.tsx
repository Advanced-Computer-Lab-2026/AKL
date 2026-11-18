import { DetailTile } from "@/components/DetailTile";
import { TextAreaField } from "@/components/TextAreaField";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import type { RequestCourse } from "../hooks/useExtraHoursRequest";
import { formatEgp, MAX_EXTRA_HOURS, MAX_TOTAL_HOURS } from "../requestRules";

/** The server's limit for the note. */
const MAX_NOTE_LENGTH = 2000;

interface ExtraHoursRequestSummaryProps {
  hours: {
    allowance: number;
    limit: number;
    graduatingWithinYear: boolean;
    draft: number;
    total: number;
    requested: number;
  };
  chosen: RequestCourse[];
  amountCents: number;
  note: string;
  onNoteChange: (note: string) => void;
  /** Why it can't be submitted yet; null when it can. */
  problem: string | null;
  isSaving: boolean;
  onSubmit: () => void;
}

/** Hours before and after, the itemized cost, an optional note and the submit button. */
export function ExtraHoursRequestSummary({
  hours,
  chosen,
  amountCents,
  note,
  onNoteChange,
  problem,
  isSaving,
  onSubmit,
}: ExtraHoursRequestSummaryProps) {
  const isOverLimit = hours.total > hours.limit;

  return (
    <form
      className="flex flex-col gap-6"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <dl className="grid grid-cols-2 gap-3">
        <DetailTile label="Allowance">{hours.allowance} h</DetailTile>
        <DetailTile label="Limit">{hours.limit} h</DetailTile>
        <DetailTile label="Draft now">{hours.draft} h</DetailTile>
        <DetailTile label="With request">
          <span className={cn(isOverLimit && "text-destructive")}>
            {hours.total} h
          </span>
        </DetailTile>
      </dl>
      <p className="text-sm text-muted-foreground">
        {hours.graduatingWithinYear
          ? `Graduating within a year, so the limit is the ${MAX_TOTAL_HOURS} h maximum.`
          : hours.allowance === 0
            ? `The bachelor project uses the allowance, so every course is extra hours and the limit is the ${MAX_TOTAL_HOURS} h maximum.`
            : `The limit is the allowance plus ${MAX_EXTRA_HOURS} h, at most ${MAX_TOTAL_HOURS} h.`}
      </p>

      <section aria-label="Cost" className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">
          {hours.requested} extra {hours.requested === 1 ? "hour" : "hours"}
        </h3>
        {chosen.length > 0 && (
          <ul className="flex flex-col gap-1 text-sm">
            {chosen.map(({ offering, hours: courseHours, rateCents }) => (
              <li key={offering._id} className="flex justify-between gap-3">
                <span>
                  {offering.course.code}
                  <span className="text-muted-foreground">
                    {" "}
                    · {courseHours} h × {formatEgp(rateCents)}
                  </span>
                </span>
                <span className="tabular-nums">
                  {formatEgp(courseHours * rateCents)}
                </span>
              </li>
            ))}
          </ul>
        )}
        <p className="flex justify-between gap-3 border-t border-border pt-2 font-semibold">
          <span>Total</span>
          <span className="tabular-nums">{formatEgp(amountCents)}</span>
        </p>
      </section>

      <TextAreaField
        id="extra-hours-note"
        label="Note for the coordinator (optional)"
        rows={3}
        maxLength={MAX_NOTE_LENGTH}
        value={note}
        disabled={isSaving}
        onChange={(event) => onNoteChange(event.target.value)}
      />

      <div className="flex flex-col gap-2">
        <p
          id="extra-hours-problem"
          aria-live="polite"
          className={cn(
            "text-sm",
            isOverLimit ? "text-destructive" : "text-muted-foreground",
          )}
        >
          {problem}
        </p>
        <Button
          type="submit"
          disabled={isSaving || problem !== null}
          aria-describedby={problem ? "extra-hours-problem" : undefined}
        >
          {isSaving ? "Submitting…" : "Submit request"}
        </Button>
        <p className="text-xs text-muted-foreground">
          The coordinator reviews it. The cost is confirmed when you submit.
        </p>
      </div>
    </form>
  );
}
