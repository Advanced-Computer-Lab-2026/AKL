import * as React from "react";
import { toast } from "sonner";

import { Alert } from "@/components/Alert";
import { TextAreaField } from "@/components/TextAreaField";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useFormSubmit } from "@/hooks/useFormSubmit";

import { reverseCancelledExtraHoursRequest } from "../api";
import { formatEgp } from "../requestRules";

interface ExtraHoursReversalFormProps {
  requestId: string;
  amountCents: number;
  settlementStatus: "PAID" | "DEFERRED";
  onBusyChange: (isBusy: boolean) => void;
  onReversed: () => void;
}

const MAX_NOTE_LENGTH = 2000;

export function ExtraHoursReversalForm({
  requestId,
  amountCents,
  settlementStatus,
  onBusyChange,
  onReversed,
}: ExtraHoursReversalFormProps) {
  const { token } = useAuth();
  const [note, setNote] = React.useState("");
  const [noteError, setNoteError] = React.useState<string>();
  const { isSaving, error, fieldErrors, submit } = useFormSubmit();
  const isPaid = settlementStatus === "PAID";
  const actionLabel = isPaid ? "Refund to wallet" : "Cancel deferred charge";

  const reverse = () => {
    if (!token) return;
    const trimmed = note.trim();
    if (!trimmed) {
      setNoteError("Enter a reason for this financial reversal.");
      return;
    }
    setNoteError(undefined);
    onBusyChange(true);
    void submit(async () => {
      try {
        await reverseCancelledExtraHoursRequest(token, requestId, trimmed);
      } finally {
        onBusyChange(false);
      }
      toast.success(
        isPaid
          ? `${formatEgp(amountCents)} refunded to the student's wallet.`
          : `${formatEgp(amountCents)} removed from the next installment.`,
      );
      onReversed();
    });
  };

  return (
    <section aria-label="Reverse cancelled charge" className="flex flex-col gap-3">
      <p className="text-sm text-muted-foreground">
        {isPaid
          ? `${formatEgp(amountCents)} will be credited to the student's wallet.`
          : `${formatEgp(amountCents)} will be removed from the next installment; no wallet credit will be made.`}
      </p>
      <TextAreaField
        id={`reversal-note-${requestId}`}
        label="Reversal reason"
        rows={2}
        required
        maxLength={MAX_NOTE_LENGTH}
        value={note}
        error={
          noteError ??
          (Array.isArray(fieldErrors.note)
            ? fieldErrors.note.join(" ")
            : fieldErrors.note)
        }
        disabled={isSaving}
        onChange={(event) => setNote(event.target.value)}
      />
      {error && <Alert>{error}</Alert>}
      <div className="flex justify-end">
        <Button
          disabled={isSaving || !note.trim()}
          onClick={reverse}
          aria-busy={isSaving}
        >
          {isSaving ? "Saving…" : actionLabel}
        </Button>
      </div>
    </section>
  );
}
