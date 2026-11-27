import { TextAreaField } from "@/components/TextAreaField";
import { Tooltip } from "@/components/Tooltip";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import type { ChargedCourse } from "../hooks/useExtraHoursRequest";
import { formatEgp } from "../requestRules";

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
  chosen: ChargedCourse[];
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
  return (
    <form
      className="flex flex-col gap-6"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      {/* The schedule's hours with this request, as text only. */}
      <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm">
        <span
          className={cn(
            "font-semibold tabular-nums",
            hours.total > hours.limit && "text-destructive",
          )}
        >
          {hours.total} of {hours.limit} h max
        </span>
        <span className="text-muted-foreground">
          {hours.allowance} h allowance · {hours.draft} h in the draft now
        </span>
        {hours.total > hours.limit && (
          <span className="w-full text-destructive">
            Over the {hours.limit}-hour limit. Remove courses from the draft
            first.
          </span>
        )}
      </p>

      <section aria-label="Cost" className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">
          {hours.requested} {hours.requested === 1 ? "hour" : "hours"}
        </h3>
        {chosen.length > 0 && (
          <ul className="flex flex-col gap-1 text-sm">
            {/* Each course's charged hours at its rate: the hours over the allowance, or in the bachelor term its own hours. */}
            {chosen.map(({ offering, rateCents, chargedHours }) => (
              <li key={offering._id} className="flex justify-between gap-3">
                <span>
                  {offering.course.code}
                  <span className="text-muted-foreground">
                    {" "}
                    · {chargedHours} h × {formatEgp(rateCents)}
                  </span>
                </span>
                <span className="tabular-nums">
                  {formatEgp(chargedHours * rateCents)}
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

      {/* Shown in the card title's info tip; read out here for screen readers. */}
      <p id="extra-hours-problem" aria-live="polite" className="sr-only">
        {problem}
      </p>
      {/* Hovering the greyed-out button says why it can't be submitted. */}
      <Tooltip
        content={problem}
        className={cn("flex flex-col", problem && "cursor-not-allowed")}
      >
        <Button
          type="submit"
          className="w-full"
          disabled={isSaving || problem !== null}
          aria-describedby={problem ? "extra-hours-problem" : undefined}
        >
          {isSaving ? "Submitting…" : "Submit request"}
        </Button>
      </Tooltip>
    </form>
  );
}
