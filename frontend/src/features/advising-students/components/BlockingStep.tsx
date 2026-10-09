import type { AdvisingStudent } from "../api";

interface BlockingStepProps {
  step: AdvisingStudent["blockingStep"];
  /** The logged-in advisor's own student: an advisor-blocked step then means "you". */
  isMine: boolean;
}

const PARTY_LABEL = {
  STUDENT: "the student",
  ADVISOR: "the advisor",
  COORDINATOR: "the coordinator",
} as const;

/** What the schedule is waiting for, and who has to act next. */
export function BlockingStep({ step, isMine }: BlockingStepProps) {
  if (!step) {
    return (
      <span className="text-muted-foreground">
        <span aria-hidden="true">—</span>
        <span className="sr-only">Nothing is blocking</span>
      </span>
    );
  }

  const isOnYou = isMine && step.by === "ADVISOR";

  return (
    <span className="flex flex-col items-start gap-1">
      <span>{step.text}</span>
      {isOnYou ? (
        // Same pill shape as the workflow status, in the palette's warm "urgent" tone,
        // so the steps the advisor has to act on stand out.
        <span className="inline-flex rounded-full bg-pill-urgent px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap text-pill-urgent-foreground">
          Waiting on you
        </span>
      ) : (
        <span className="text-xs text-muted-foreground">
          Waiting on {PARTY_LABEL[step.by]}
        </span>
      )}
    </span>
  );
}
