import { StatusPill } from "@/components/StatusPill";

import type { PlanStatus } from "../api";

/**
 * Where a student's plan stands. A rejected plan is a draft again (Req 113),
 * told apart by the coordinator's decision.
 */
export type PlanState =
  | "NOT_STARTED"
  | "DRAFT"
  | "REJECTED"
  | "SUBMITTED"
  | "ACCEPTED";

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
  SUBMITTED: "Awaiting coordinator",
  ACCEPTED: "Accepted",
};

/** The plan's status, the same on the list and the plan page. */
export function PlanStatusPill({ state }: { state: PlanState }) {
  if (state === "SUBMITTED") {
    return (
      <StatusPill className="bg-pill-urgent text-pill-urgent-foreground">
        {LABELS[state]}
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
  return <StatusPill tone={tone}>{LABELS[state]}</StatusPill>;
}
