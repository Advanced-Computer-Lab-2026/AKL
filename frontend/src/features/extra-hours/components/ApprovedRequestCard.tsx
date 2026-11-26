import { ListPanel } from "@/components/ListPanel";
import { StatusPill } from "@/components/StatusPill";

import {
  DECISION_LABEL,
  DECISION_TONE,
  SETTLEMENT_STATUS_LABEL,
  SETTLEMENT_STATUS_TONE,
} from "../labels";
import type { Detail, ExtraHoursRequestRow, Settlement } from "../types";
import { CostBreakdown } from "./CostBreakdown";
import { GatewayActions } from "./GatewayActions";
import { RequestHistory } from "./RequestHistory";
import { SettlementActions } from "./SettlementActions";
import { SettlementSummary } from "./SettlementSummary";
import { formatDate } from "@/lib/dateTime";
import { cn } from "@/lib/utils";

/** A card inside the request's card, a shade off its background. */
const INNER_CARD = "rounded-container border border-border bg-background p-4";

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
  const isUnsettled = request.decision === "APPROVED" && !settlement;
  const canSettle =
    isUnsettled &&
    ["AWAITING_PAYMENT_CHOICE", "FAILED", "CANCELLED"].includes(
      request.settlementStatus,
    );
  const isCheckingOut =
    isUnsettled && request.settlementStatus === "PROCESSING";

  return (
    <ListPanel
      title={`${hours} extra ${hours === 1 ? "hour" : "hours"}`}
      description={decidedAt ? `${decided} ${formatDate(decidedAt)}` : decided}
      aside={
        isRejected ? (
          <StatusPill tone={DECISION_TONE.REJECTED}>
            {DECISION_LABEL.REJECTED}
          </StatusPill>
        ) : (
          <StatusPill tone={SETTLEMENT_STATUS_TONE[request.settlementStatus]}>
            {SETTLEMENT_STATUS_LABEL[request.settlementStatus]}
          </StatusPill>
        )
      }
    >
      {/* Two cards inside: the price breakdown, and the history and settlement. */}
      <div className="grid grid-cols-1 gap-4 px-5 pb-5 text-sm md:grid-cols-2">
        <div className={INNER_CARD}>
          <CostBreakdown
            items={request.items}
            totalCents={request.amountCents}
          />
        </div>
        <div className={cn(INNER_CARD, "flex flex-col gap-4")}>
          {/* #95; the coordinator's note shows under the decision. */}
          <section aria-label="History">
            <RequestHistory request={request} />
          </section>
          {/* Kept at the bottom, level with the total. */}
          <div className="mt-auto">
            {canSettle && (
              <SettlementActions
                requestId={request._id}
                amountCents={request.amountCents}
                onSettled={onSettled}
              />
            )}
            {isCheckingOut && (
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
          </div>
        </div>
      </div>
    </ListPanel>
  );
}
