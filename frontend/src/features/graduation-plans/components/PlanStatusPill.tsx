import { StatusPill } from "@/components/StatusPill";

import type { PlanStatus } from "../api";

/**
 * Where a student's plan stands. A rejected plan is a draft again (Req 113),
 * told apart by the coordinator's decision.
 */
export type PlanState =
  "NOT_STARTED" | "DRAFT" | "REJECTED" | "SUBMITTED" | "ACCEPTED";

export function planStateOf(
  plan: {
    status: PlanStatus;
    decision: "ACCEPTED" | "REJECTED" | null | { outcome: string };
  } | null,
): PlanState {
  if (!plan) return "NOT_STARTED";
  if (plan.status !== "DRAFT") return plan.status;
  const outcome =
    typeof plan.decision === "string" ? plan.decision : plan.decision?.outcome;
  return outcome === "REJECTED" ? "REJECTED" : "DRAFT";
}

const LABELS: Record<PlanState, string> = {
  NOT_STARTED: "Not started",
  DRAFT: "Draft",
  REJECTED: "Rejected, back to draft",
  SUBMITTED: "Published",
  ACCEPTED: "Accepted",
};

/**
 * The plan's status, the same on the list and the plan page. `label` replaces
 * the text, e.g. "Rejected" for the coordinator, who sees the submission.
 */
export function PlanStatusPill({
  state,
  label,
}: {
  state: PlanState;
  label?: string;
}) {
  if (state === "SUBMITTED") {
    return (
      // Published: the palette's eucalyptus (info), apart from green Accepted and red Rejected.
      <StatusPill className="bg-[var(--jd-eucalyptus-100)] text-[var(--jd-eucalyptus-800)] dark:bg-[var(--jd-eucalyptus-700)] dark:text-[var(--jd-eucalyptus-50)]">
        {label ?? LABELS[state]}
      </StatusPill>
    );
  }
  const tone =
    state === "NOT_STARTED"
      ? "muted"
      : state === "ACCEPTED"
        ? "on"
        : state === "REJECTED"
          ? "off"
          : "default";
  return <StatusPill tone={tone}>{label ?? LABELS[state]}</StatusPill>;
}
