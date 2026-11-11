import { ChevronDown } from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { Dialog } from "@/components/Dialog";
import { StatusPill } from "@/components/StatusPill";
import { TextField } from "@/components/TextField";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useFormSubmit } from "@/hooks/useFormSubmit";

import { decideMandatoryRemoval } from "../api";
import type { RemovalRequestRow } from "../types";

const STATUS_LABEL = {
  PENDING: "Pending",
  APPROVED: "Approved",
  REJECTED: "Rejected",
} as const;
const STATUS_TONE = {
  PENDING: "active",
  APPROVED: "on",
  REJECTED: "off",
} as const;

interface RemovalStatusDialogProps {
  request: RemovalRequestRow;
  /** Reloads the list after a decision. */
  onDecided: () => void;
}

/** The request's status; selecting it opens a small dialog to approve or reject it with a response note. */
export function RemovalStatusDialog({
  request,
  onDecided,
}: RemovalStatusDialogProps) {
  const { token } = useAuth();
  const { isSaving, error, submit } = useFormSubmit();
  const [isOpen, setIsOpen] = React.useState(false);
  const [responseNote, setResponseNote] = React.useState("");
  const isPending = request.status === "PENDING";

  const decide = (decision: "APPROVED" | "REJECTED") => {
    if (!token) return;
    void submit(async () => {
      await decideMandatoryRemoval(
        token,
        request.student.id,
        request.id,
        decision,
        responseNote || undefined,
      );
      toast.success(
        decision === "APPROVED" ? "Removal approved." : "Removal rejected.",
      );
      setIsOpen(false);
      onDecided();
    });
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        aria-label={`${STATUS_LABEL[request.status]}: open request`}
        className="inline-flex items-center gap-1 rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <StatusPill tone={STATUS_TONE[request.status]}>
          {STATUS_LABEL[request.status]}
        </StatusPill>
        <ChevronDown
          aria-hidden="true"
          className="size-4 text-muted-foreground"
        />
      </button>
      <Dialog
        open={isOpen}
        onOpenChange={setIsOpen}
        title="Removal request"
      >
        <div className="flex flex-col gap-3 text-sm">
          {request.note && (
            <p>
              <span className="font-semibold">Advisor note: </span>
              {request.note}
            </p>
          )}
          {isPending ? (
            <>
              <TextField
                id={`response-note-${request.id}`}
                label="Response note (optional)"
                maxLength={1000}
                value={responseNote}
                onChange={(event) => setResponseNote(event.target.value)}
              />
              {error && <p className="text-sm text-destructive">{error}</p>}
              <div className="flex justify-end gap-2">
                <Button
                  variant="outline"
                  disabled={isSaving}
                  onClick={() => decide("REJECTED")}
                >
                  Reject
                </Button>
                <Button disabled={isSaving} onClick={() => decide("APPROVED")}>
                  Approve
                </Button>
              </div>
            </>
          ) : (
            <p>
              <span className="font-semibold">
                {STATUS_LABEL[request.status]} by {request.decidedBy ?? "—"}
                {request.responseNote ? ": " : "."}
              </span>
              {request.responseNote}
            </p>
          )}
        </div>
      </Dialog>
    </>
  );
}
