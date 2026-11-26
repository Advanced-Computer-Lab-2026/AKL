import { PROGRESS_STEPS, type Progress } from "../progressStep";

interface ScheduleProgressBarProps {
  progress: Progress;
}

/** The bar at the bottom of "Due soon": how far the advising schedule is. */
export function ScheduleProgressBar({ progress }: ScheduleProgressBarProps) {
  const label = `${progress.step} of ${PROGRESS_STEPS.length} steps done`;

  return (
    <div className="mt-auto flex flex-col gap-1.5 pt-4">
      <p className="flex justify-between gap-3 text-xs">
        <span className="text-muted-foreground">
          {progress.waitingOn ?? "Your schedule"}
        </span>
        <span className="font-semibold tabular-nums">{label}</span>
      </p>
      <progress
        value={progress.step}
        max={PROGRESS_STEPS.length}
        aria-label={`Schedule progress: ${label}`}
        className="h-2 w-full appearance-none overflow-hidden rounded-full [&::-moz-progress-bar]:bg-primary [&::-webkit-progress-bar]:bg-foreground/15 [&::-webkit-progress-value]:bg-primary"
      />
    </div>
  );
}
