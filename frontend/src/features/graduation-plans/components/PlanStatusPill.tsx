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
      // Published: the solid espresso, which none of the other states uses
      // (sage Accepted, pale sage Draft, beige Not started, red Rejected).
      <StatusPill tone="active">{label ?? LABELS[state]}</StatusPill>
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
