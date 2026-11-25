import { ChevronDown } from "lucide-react";
import * as React from "react";

import { Dialog } from "@/components/Dialog";
import { StatusPill } from "@/components/StatusPill";
import { useAuth } from "@/hooks/useAuth";

import { DECISION_LABEL, DECISION_TONE } from "../labels";
import type { ExtraHoursRequestRow } from "../types";
import { ExtraHoursDecisionForm } from "./ExtraHoursDecisionForm";
import { ExtraHoursRequestDetails } from "./ExtraHoursRequestDetails";
import { ExtraHoursCancelForm } from "./ExtraHoursCancelForm";
import { ExtraHoursReversalForm } from "./ExtraHoursReversalForm";
import { WithdrawRequestForm } from "./WithdrawRequestForm";

interface ExtraHoursRequestDialogProps {
  request: ExtraHoursRequestRow;
  /** Only the coordinator approves or rejects; others see the details only. */
  canDecide: boolean;
  /** Finance roles can reverse charges on already-cancelled requests. */
  canReverse?: boolean;
  /** Reloads the list after a decision. */
  onDecided: () => void;
  trigger?: React.ReactNode;
}

/**
 * The request's decision opens its details (#84) and the appropriate
 * coordinator cancellation, finance reversal, or advisor withdrawal action.
 */
export function ExtraHoursRequestDialog({
  request,
  canDecide,
  canReverse = false,
  onDecided,
  trigger,
}: ExtraHoursRequestDialogProps) {
  const { user } = useAuth();
  const [isOpen, setIsOpen] = React.useState(false);
  const [isDeciding, setIsDeciding] = React.useState(false);
  const { student } = request;
  const studentId = student.studentProfile?.studentId;
  const isPending = request.decision === "PENDING";
  const canReverseCharge =
    canReverse &&
    request.decision === "CANCELLED" &&
    ["PAID", "DEFERRED"].includes(request.settlementStatus);
  // #96: only the advisor who submitted it, and only before a decision.
  const canWithdraw =
    !canDecide && isPending && request.requestedBy?._id === user?.id;
  const finish = () => {
    setIsOpen(false);
    onDecided();
  };

  return (
    <>
      {trigger ? (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="font-semibold text-primary underline-offset-4 hover:underline"
        >
          {trigger}
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-label={`${DECISION_LABEL[request.decision]}: open ${student.fullName}'s request`}
          className="inline-flex items-center gap-1 rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <StatusPill tone={DECISION_TONE[request.decision]}>
            {DECISION_LABEL[request.decision]}
          </StatusPill>
          <ChevronDown
            aria-hidden="true"
            className="size-4 text-muted-foreground"
          />
        </button>
      )}
      <Dialog
        medium
        open={isOpen}
        onOpenChange={(next) => {
          if (!isDeciding) setIsOpen(next);
        }}
        overline={
          studentId ? `${student.fullName} · ${studentId}` : student.fullName
        }
        title="Extra-hours request"
        subtitle={`${DECISION_LABEL[request.decision]} · ${request.requestedHours} h`}
      >
        <ExtraHoursRequestDetails
          request={request}
          aside={
            canDecide && isPending ? (
              <ExtraHoursDecisionForm
                requestId={request._id}
                onBusyChange={setIsDeciding}
                onDecided={finish}
              />
            ) : canWithdraw ? (
              <WithdrawRequestForm
                requestId={request._id}
                onBusyChange={setIsDeciding}
                onWithdrawn={finish}
              />
            ) : canDecide && request.decision === "APPROVED" ? (
              <ExtraHoursCancelForm
                requestId={request._id}
                onBusyChange={setIsDeciding}
                onCanceled={finish}
              />
            ) : canReverseCharge ? (
              <ExtraHoursReversalForm
                requestId={request._id}
                amountCents={request.amountCents}
                settlementStatus={
                  request.settlementStatus === "PAID" ? "PAID" : "DEFERRED"
                }
                onBusyChange={setIsDeciding}
                onReversed={finish}
              />
            ) : null
          }
        />
      </Dialog>
    </>
  );
}
