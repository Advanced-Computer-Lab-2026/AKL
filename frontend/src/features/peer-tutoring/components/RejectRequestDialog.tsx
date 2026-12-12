import * as React from "react";

import { Dialog } from "@/components/Dialog";
import { TextAreaField } from "@/components/TextAreaField";
import { Button } from "@/components/ui/button";

import { decideTutorApplication } from "../api";
import { usePeerAction } from "../hooks/usePeerAction";
import type { TutorApplicationRow } from "../types";

interface RejectRequestDialogProps {
  request: TutorApplicationRow;
  onOpenChange: (open: boolean) => void;
  onDecided: () => void;
}

const MIN_REASON = 5;

/** Turns down a request to tutor, with the reason the student will read. */
export function RejectRequestDialog({ request, onOpenChange, onDecided }: RejectRequestDialogProps) {
  const [note, setNote] = React.useState("");
  const [error, setError] = React.useState<string>();
  const { run, isBusy } = usePeerAction();

  const handleReject = async () => {
    if (note.trim().length < MIN_REASON) {
      setError("Give the student a reason, so they know what to improve.");
      return;
    }
    const isDone = await run(
      (token) => decideTutorApplication(token, request.id, { decision: "REJECTED", note: note.trim() }),
      `${request.student.fullName}'s request for ${request.course.code} was rejected.`,
      onDecided,
    );
    if (isDone) onOpenChange(false);
  };

  return (
    <Dialog
      open
      onOpenChange={(open) => !isBusy && onOpenChange(open)}
      title="Reject this request?"
      overline={`${request.student.fullName} · ${request.course.code}`}
    >
      <div className="flex flex-col gap-4">
        <p className="text-sm text-muted-foreground">
          The student sees your reason and can change their answers and ask again.
        </p>
        <TextAreaField
          id="reject-reason"
          label="Reason"
          isRequired
          rows={4}
          maxLength={500}
          placeholder="e.g. Please say how you'd run a session and which topics you'd cover."
          value={note}
          onChange={(event) => {
            setNote(event.target.value);
            setError(undefined);
          }}
          error={error}
        />
        <div className="flex flex-wrap justify-end gap-3">
          <Button variant="outline" size="lg" disabled={isBusy} onClick={() => onOpenChange(false)}>
            Keep it waiting
          </Button>
          <Button variant="destructive" size="lg" disabled={isBusy} onClick={handleReject}>
            {isBusy ? "Rejecting…" : "Reject request"}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
