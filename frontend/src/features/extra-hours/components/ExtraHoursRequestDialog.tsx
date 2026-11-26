import { ChevronRight } from "lucide-react";
import * as React from "react";

import { Dialog } from "@/components/Dialog";
import { useAuth } from "@/hooks/useAuth";

import { DECISION_LABEL } from "../labels";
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
  /** The link's text, e.g. the request's course codes. */
  children: React.ReactNode;
}

/**
 * A link that opens the request's details (#84) and,
 * while it is pending, the coordinator's decision form (#87) or, for the
 * advisor who submitted it, the option to withdraw it (#96).
 */
export function ExtraHoursRequestDialog({
  request,
  canDecide,
  canReverse = false,
  onDecided,
  children,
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
      {/* Styled like the course names on Registered courses. */}
      <button
        type="button"
        aria-haspopup="dialog"
        data-row-action
        onClick={() => setIsOpen(true)}
        className="group/open -mx-1 inline rounded-md px-1 text-left underline decoration-border decoration-2 underline-offset-4 transition-colors outline-none hover:decoration-foreground focus-visible:ring-3 focus-visible:ring-ring/60 motion-reduce:transition-none"
      >
        {children}
        <span className="sr-only">
          , open {student.fullName}&apos;s request
        </span>
        <ChevronRight
          aria-hidden="true"
          // Inline, so it follows the last course when the codes wrap.
          className="ms-1 inline size-4 align-[-0.2em] text-muted-foreground transition-transform group-hover/open:translate-x-0.5 group-hover/open:text-foreground motion-reduce:transition-none"
        />
      </button>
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
