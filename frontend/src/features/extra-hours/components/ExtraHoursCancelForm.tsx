import * as React from "react";
import { toast } from "sonner";

import { Alert } from "@/components/Alert";
import { TextAreaField } from "@/components/TextAreaField";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useFormSubmit } from "@/hooks/useFormSubmit";

import { cancelExtraHoursRequest } from "../api";

interface ExtraHoursCancelFormProps {
  requestId: string;
  onBusyChange: (isBusy: boolean) => void;
  onCanceled: () => void;
}

const MAX_NOTE_LENGTH = 2000;

export function ExtraHoursCancelForm({
  requestId,
  onBusyChange,
  onCanceled,
}: ExtraHoursCancelFormProps) {
  const { token } = useAuth();
  const [note, setNote] = React.useState("");
  const [noteError, setNoteError] = React.useState<string>();
  const [isAsking, setIsAsking] = React.useState(false);
  const { isSaving, error, fieldErrors, submit } = useFormSubmit();

  const cancel = () => {
    if (!token) return;
    const trimmed = note.trim();
    if (!trimmed) {
      setNoteError("Enter a reason for cancelling this request.");
      return;
    }
    setNoteError(undefined);
    onBusyChange(true);
    void submit(async () => {
      try {
        await cancelExtraHoursRequest(token, requestId, trimmed);
      } finally {
        onBusyChange(false);
      }
      toast.success(
        "Request cancelled. Reverse any paid or deferred charge in Finance → Charges & Requests.",
      );
      onCanceled();
    });
  };

  if (!isAsking) {
    return (
      <div className="flex justify-end">
        <Button variant="destructive" onClick={() => setIsAsking(true)}>
          Cancel request
        </Button>
      </div>
    );
  }

  return (
    <section aria-label="Cancel approved request" className="flex flex-col gap-3">
      <p className="text-sm text-muted-foreground">
        The extra courses will be removed from the draft. Any paid or deferred
        charge must then be reversed in Finance.
      </p>
      <TextAreaField
        id={`cancel-note-${requestId}`}
        label="Cancellation reason"
        rows={2}
        required
        autoFocus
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
          variant="destructive"
          disabled={isSaving || !note.trim()}
          onClick={cancel}
          aria-busy={isSaving}
        >
          {isSaving ? "Cancelling…" : "Cancel request"}
        </Button>
      </div>
    </section>
  );
}
