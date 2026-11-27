import * as React from "react";
import { toast } from "sonner";

import { Alert } from "@/components/Alert";
import { TextAreaField } from "@/components/TextAreaField";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useFormSubmit } from "@/hooks/useFormSubmit";

import { decideExtraHoursRequest } from "../api";

/** The server's limit for the note. */
const MAX_NOTE_LENGTH = 2000;

type Decision = "APPROVED" | "REJECTED";

interface ExtraHoursDecisionFormProps {
  requestId: string;
  /** Called once decided, so the list can reload. */
  onDecided: () => void;
  /** Tells the dialog not to close while the decision is being saved. */
  onBusyChange: (isBusy: boolean) => void;
}

/**
 * #87: the coordinator approves or rejects a pending request with a response
 * note. Approval lets the student settle it; the hours and courses are only
 * added once it is paid or deferred.
 */
export function ExtraHoursDecisionForm({
  requestId,
  onDecided,
  onBusyChange,
}: ExtraHoursDecisionFormProps) {
  const { token } = useAuth();
  const [note, setNote] = React.useState("");
  const [noteError, setNoteError] = React.useState<string>();
  const { isSaving, error, fieldErrors, submit } = useFormSubmit();

  const decide = (decision: Decision) => {
    if (!token) return;
    const trimmed = note.trim();
    if (!trimmed) {
      setNoteError("Enter a response note for the advisor and student.");
      return;
    }
    setNoteError(undefined);
    onBusyChange(true);
    void submit(async () => {
      try {
        await decideExtraHoursRequest(token, requestId, decision, trimmed);
      } finally {
        onBusyChange(false);
      }
      toast.success(
        decision === "APPROVED"
          ? "Request approved. The student can now pay or defer it."
          : "Request rejected.",
      );
      onDecided();
    });
  };

  return (
    <section aria-label="Your decision" className="flex flex-col gap-3">
      <TextAreaField
        id={`decision-note-${requestId}`}
        label="Response note"
        rows={2}
        isRequired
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
      <p className="text-xs text-muted-foreground">
        Approving re-checks the rules and cost. The hours and courses are added
        once the student pays or defers.
      </p>
      {error && <Alert>{error}</Alert>}
      <div className="flex flex-wrap justify-end gap-2">
        {/* Both decisions need the response note, so they stay dimmed until one is written. */}
        <Button
          variant="destructive"
          disabled={isSaving || !note.trim()}
          onClick={() => decide("REJECTED")}
        >
          Reject
        </Button>
        <Button
          variant="approve"
          disabled={isSaving || !note.trim()}
          onClick={() => decide("APPROVED")}
        >
          {isSaving ? "Saving…" : "Approve"}
        </Button>
      </div>
    </section>
  );
}
