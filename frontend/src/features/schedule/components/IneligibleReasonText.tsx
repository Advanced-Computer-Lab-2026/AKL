import { StatusPill } from "@/components/StatusPill";

const NEEDS_PREREQUISITES_PATTERN = /^needs\s+(.+?)\s+passed first\.?$/i;

interface IneligibleReasonTextProps {
  reason: string;
  /** Capitalize the leading word when rendered as a standalone sentence. */
  capitalize?: boolean;
}

/**
 * Renders a course-ineligibility reason, turning unmet prerequisite course
 * codes ("needs CSEN 102, CSEN 202 passed first") into StatusPill tags.
 */
export function IneligibleReasonText({
  reason,
  capitalize = false,
}: IneligibleReasonTextProps) {
  const match = NEEDS_PREREQUISITES_PATTERN.exec(reason.trim());
  if (match) {
    const codes = match[1]
      .split(",")
      .map((code) => code.trim())
      .filter((code) => Boolean(code) && code !== "a prerequisite");
    if (codes.length > 0) {
      return (
        <span className="inline-flex flex-wrap items-center gap-1">
          <span>{capitalize ? "Needs" : "needs"}</span>
          {codes.map((code) => (
            <StatusPill key={code} className="px-2 py-0.5 tabular-nums">
              {code}
            </StatusPill>
          ))}
          <span>passed first</span>
        </span>
      );
    }
  }

  const formatted = capitalize
    ? reason.charAt(0).toUpperCase() + reason.slice(1)
    : reason;
  return <>{formatted}</>;
}
