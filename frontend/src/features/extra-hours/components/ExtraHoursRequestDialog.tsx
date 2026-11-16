import { ChevronDown } from "lucide-react";
import * as React from "react";

import { Dialog } from "@/components/Dialog";
import { StatusPill } from "@/components/StatusPill";

import { DECISION_LABEL, DECISION_TONE } from "../labels";
import type { ExtraHoursRequestRow } from "../types";
import { ExtraHoursDecisionForm } from "./ExtraHoursDecisionForm";
import { ExtraHoursRequestDetails } from "./ExtraHoursRequestDetails";

interface ExtraHoursRequestDialogProps {
  request: ExtraHoursRequestRow;
  /** Only the coordinator approves or rejects; others see the details only. */
  canDecide: boolean;
  /** Reloads the list after a decision. */
  onDecided: () => void;
}

/**
 * The request's decision; selecting it opens the request's details (#84) and,
 * while it is pending, the coordinator's decision form (#87).
 */
export function ExtraHoursRequestDialog({
  request,
  canDecide,
  onDecided,
}: ExtraHoursRequestDialogProps) {
  const [isOpen, setIsOpen] = React.useState(false);
  const [isDeciding, setIsDeciding] = React.useState(false);
  const { student } = request;
  const studentId = student.studentProfile?.studentId;

  return (
    <>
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
            canDecide &&
            request.decision === "PENDING" && (
              <ExtraHoursDecisionForm
                requestId={request._id}
                onBusyChange={setIsDeciding}
                onDecided={() => {
                  setIsOpen(false);
                  onDecided();
                }}
              />
            )
          }
        />
      </Dialog>
    </>
  );
}
