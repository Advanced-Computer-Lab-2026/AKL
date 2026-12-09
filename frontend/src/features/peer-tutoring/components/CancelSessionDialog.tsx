import * as React from "react";

import { Dialog } from "@/components/Dialog";
import { TextAreaField } from "@/components/TextAreaField";
import { Button } from "@/components/ui/button";

import { cancelSession } from "../api";
import { usePeerAction } from "../hooks/usePeerAction";
import { plural } from "../labels";
import type { SessionDetail } from "../types";

interface CancelSessionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  session: SessionDetail;
  onCancelled: (session: SessionDetail) => void;
}

/** Calls off a session that hasn't started, with an optional reason for the students who joined. */
export function CancelSessionDialog({ open, onOpenChange, session, onCancelled }: CancelSessionDialogProps) {
  const [reason, setReason] = React.useState("");
  const { run, isBusy } = usePeerAction();

  const handleConfirm = async () => {
    const isDone = await run(
      (token) => cancelSession(token, session.id, reason),
      "The session was cancelled.",
      onCancelled,
    );
    if (isDone) onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange} title="Cancel this session?" overline={session.title}>
      <div className="flex flex-col gap-4">
        <p className="text-sm text-muted-foreground">
          {session.attendeeCount
            ? `${plural(session.attendeeCount, "student")} joined. They'll see it as cancelled, with your reason.`
            : "Nobody has joined yet."}{" "}
          This can't be undone.
        </p>
        <TextAreaField
          id="cancel-reason"
          label="Reason (optional)"
          rows={3}
          maxLength={500}
          placeholder="e.g. The exam was moved; I'll schedule a new session next week."
          value={reason}
          onChange={(event) => setReason(event.target.value)}
        />
        <div className="flex flex-wrap justify-end gap-3">
          <Button variant="outline" size="lg" disabled={isBusy} onClick={() => onOpenChange(false)}>
            Keep session
          </Button>
          <Button variant="destructive" size="lg" disabled={isBusy} onClick={handleConfirm}>
            {isBusy ? "Cancelling…" : "Cancel session"}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
