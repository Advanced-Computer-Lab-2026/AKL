import { StatusPill } from "@/components/StatusPill";
import { formatTerm } from "@/features/advising-students/labels";

import type { StudentPlanReadiness } from "../api";

type ReadinessSummary = Pick<
  StudentPlanReadiness,
  "status" | "targetTerm" | "blockedCount"
>;

export const READINESS_LABEL = {
  READY: "Ready",
  EXIT_EXAM_POSSIBLE: "Exit exam possible",
  NOT_READY: "Not ready",
} as const;

export const READINESS_TONE = {
  READY: "on",
  EXIT_EXAM_POSSIBLE: "default",
  NOT_READY: "off",
} as const;

const plural = (count: number, word: string) =>
  `${count} ${word}${count === 1 ? "" : "s"}`;

/** Why the student isn't ready for the next term, or null when only the hours are the issue. */
export function readinessReason(readiness: ReadinessSummary) {
  if (readiness.blockedCount === 0) return null;
  const term = formatTerm(readiness.targetTerm);
  const sentence = `${plural(readiness.blockedCount, "remaining course")} can't be placed in ${term}.`;
  return readiness.status === "EXIT_EXAM_POSSIBLE"
    ? `${sentence} A failed course could be covered by an exit exam.`
    : sentence;
}

/** The readiness of a student for the next term; the reason shows only where asked for. */
export function ReadinessBadge({
  readiness,
  showReason = false,
  centered = false,
}: {
  readiness: ReadinessSummary;
  showReason?: boolean;
  centered?: boolean;
}) {
  return (
    <div
      className={
        centered
          ? "flex flex-col items-center gap-1 text-center"
          : "flex flex-col items-start gap-1"
      }
    >
      <StatusPill tone={READINESS_TONE[readiness.status]}>
        {READINESS_LABEL[readiness.status]}
      </StatusPill>
      {showReason && readinessReason(readiness) && (
        <span className="text-sm text-muted-foreground">
          {readinessReason(readiness)}
        </span>
      )}
    </div>
  );
}
