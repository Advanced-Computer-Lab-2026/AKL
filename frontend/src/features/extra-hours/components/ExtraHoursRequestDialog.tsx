import { ChevronDown } from "lucide-react";
import * as React from "react";

import { Dialog } from "@/components/Dialog";
import { StatusPill } from "@/components/StatusPill";

import { DECISION_LABEL, DECISION_TONE } from "../labels";
import type { ExtraHoursRequestRow } from "../types";
import { ExtraHoursRequestDetails } from "./ExtraHoursRequestDetails";

interface ExtraHoursRequestDialogProps {
  request: ExtraHoursRequestRow;
}

/** The request's decision; selecting it opens the request's details (#84). */
export function ExtraHoursRequestDialog({
  request,
}: ExtraHoursRequestDialogProps) {
  const [isOpen, setIsOpen] = React.useState(false);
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
        open={isOpen}
        onOpenChange={setIsOpen}
        overline={
          studentId ? `${student.fullName} · ${studentId}` : student.fullName
        }
        title="Extra-hours request"
        subtitle={`${DECISION_LABEL[request.decision]} · ${request.requestedHours} h`}
      >
        <ExtraHoursRequestDetails request={request} />
      </Dialog>
    </>
  );
}
