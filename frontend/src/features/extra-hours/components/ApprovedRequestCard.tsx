import { ListPanel } from "@/components/ListPanel";
import { StatusPill } from "@/components/StatusPill";

import {
  DECISION_LABEL,
  DECISION_TONE,
  SETTLEMENT_STATUS_LABEL,
  SETTLEMENT_STATUS_TONE,
} from "../labels";
import { formatEgp } from "../requestRules";
import type { Detail, ExtraHoursRequestRow, Settlement } from "../types";
import { CostBreakdownTable } from "./CostBreakdownTable";
import { RequestHistoryButton } from "./RequestHistoryButton";
import { GatewayActions } from "./GatewayActions";
import { SettlementActions } from "./SettlementActions";
import { SettlementSummary } from "./SettlementSummary";

/** "15 Nov 2026" */
const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

interface ApprovedRequestCardProps {
  request: ExtraHoursRequestRow;
  /** Its payment or deferred charge; null until it is settled. */
  settlement: Settlement | null;
  attempts?: Detail["attempts"];
  /** Called once the student settles it, so the list can reload. */
  onSettled: () => void;
}

/**
 * One of the student's requests: its courses with credit hours, price per
 * hour and subtotals, and the total cost (#88); how to settle it (#90–92);
 * how it was settled, with its receipt (#94, #97); and its history (#95).
 */
export function ApprovedRequestCard({
  request,
  settlement,
  attempts = [],
  onSettled,
}: ApprovedRequestCardProps) {
  const isRejected = request.decision === "REJECTED";
  const decidedAt = request.history.find(
    (entry) => entry.action === "APPROVED" || entry.action === "REJECTED",
  )?.at;
  const decided = isRejected ? "Rejected" : "Approved";
  const hours = request.requestedHours;

  return (
    <ListPanel
      title={`${hours} extra ${hours === 1 ? "hour" : "hours"}`}
      description={decidedAt ? `${decided} ${formatDate(decidedAt)}` : decided}
      aside={
        <div className="flex flex-wrap items-center justify-end gap-2">
          <RequestHistoryButton request={request} />
          {isRejected ? (
            <StatusPill tone={DECISION_TONE.REJECTED}>
              {DECISION_LABEL.REJECTED}
            </StatusPill>
          ) : (
            <StatusPill tone={SETTLEMENT_STATUS_TONE[request.settlementStatus]}>
              {SETTLEMENT_STATUS_LABEL[request.settlementStatus]}
            </StatusPill>
          )}
        </div>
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
      {request.decision === "APPROVED" &&
        !settlement &&
        ["AWAITING_PAYMENT_CHOICE", "FAILED", "CANCELLED"].includes(
          request.settlementStatus,
        ) && (
          <SettlementActions
            requestId={request._id}
            amountCents={request.amountCents}
            onSettled={onSettled}
          />
        )}
      {request.decision === "APPROVED" &&
        !settlement &&
        request.settlementStatus === "PROCESSING" && (
          <GatewayActions
            requestId={request._id}
            attempts={attempts}
            onUpdated={onSettled}
          />
        )}
      {settlement && (
        <SettlementSummary
          requestId={request._id}
          amountCents={request.amountCents}
          settlement={settlement}
        />
      )}
    </ListPanel>
  );
}
