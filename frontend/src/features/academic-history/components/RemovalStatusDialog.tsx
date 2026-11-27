import * as React from "react";
import { toast } from "sonner";

import { Dialog } from "@/components/Dialog";
import { ROW_ACTION_CLASS, RowActionLabel } from "@/components/RowActionLabel";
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

/** The request's status as a pill. */
export function RemovalStatusPill({
  status,
}: {
  status: RemovalRequestRow["status"];
}) {
  return (
    <StatusPill tone={STATUS_TONE[status]}>{STATUS_LABEL[status]}</StatusPill>
  );
}

interface RemovalStatusDialogProps {
  request: RemovalRequestRow;
  /** Reloads the list after a decision. */
  onDecided: () => void;
  /** What the trigger shows. */
  children: React.ReactNode;
}

/** A trigger that opens a small dialog to approve or reject it with a response note. */
export function RemovalStatusDialog({
  request,
  onDecided,
  children,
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
        data-row-action
        onClick={() => setIsOpen(true)}
        aria-haspopup="dialog"
        className={`${ROW_ACTION_CLASS} font-semibold`}
      >
        <RowActionLabel>{children}</RowActionLabel>
        <span className="sr-only">, view removal request</span>
      </button>
      <Dialog open={isOpen} onOpenChange={setIsOpen} title="Removal request">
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
                  variant="destructive"
                  disabled={isSaving}
                  onClick={() => decide("REJECTED")}
                >
                  Reject
                </Button>
                <Button
                  variant="approve"
                  disabled={isSaving}
                  onClick={() => decide("APPROVED")}
                >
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
