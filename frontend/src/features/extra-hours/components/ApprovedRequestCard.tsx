import { ListPanel } from "@/components/ListPanel";
import { StatusPill } from "@/components/StatusPill";

import { SETTLEMENT_STATUS_LABEL, SETTLEMENT_STATUS_TONE } from "../labels";
import { formatEgp } from "../requestRules";
import type { ExtraHoursRequestRow } from "../types";
import { CostBreakdownTable } from "./CostBreakdownTable";

/** "15 Nov 2026" */
const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

interface ApprovedRequestCardProps {
  request: ExtraHoursRequestRow;
}

/**
 * #88: one coordinator-approved request as the student sees it: its courses
 * with credit hours, price per hour and subtotals, and the total cost.
 */
export function ApprovedRequestCard({ request }: ApprovedRequestCardProps) {
  const approvedAt = request.history.find(
    (entry) => entry.action === "APPROVED",
  )?.at;
  const hours = request.requestedHours;

  return (
    <ListPanel
      title={`${hours} extra ${hours === 1 ? "hour" : "hours"}`}
      description={
        approvedAt ? `Approved ${formatDate(approvedAt)}` : "Approved"
      }
      aside={
        <StatusPill tone={SETTLEMENT_STATUS_TONE[request.settlementStatus]}>
          {SETTLEMENT_STATUS_LABEL[request.settlementStatus]}
        </StatusPill>
      }
      footer={
        <p className="flex justify-between gap-3 font-semibold">
          <span>Total</span>
          <span className="tabular-nums">{formatEgp(request.amountCents)}</span>
        </p>
      }
    >
      {request.responseNote && (
        <p className="px-5 pb-3 text-sm whitespace-pre-line">
          <span className="font-semibold">Coordinator&apos;s note: </span>
          {request.responseNote}
        </p>
      )}
      <CostBreakdownTable items={request.items} />
    </ListPanel>
  );
}
