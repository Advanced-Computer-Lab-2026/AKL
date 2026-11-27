import * as React from "react";
import { toast } from "sonner";

import { SectionCard } from "@/components/SectionCard";
import { TextAreaField } from "@/components/TextAreaField";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";

import { decideSlotChangeRequest } from "../api";
import type { SlotAlternative, SlotChangeDetail } from "../types";

/** The server's limit for the note. */
const MAX_NOTE_LENGTH = 1000;

interface SlotChangeDecisionFormProps {
  request: SlotChangeDetail;
  /** The group chosen in the comparison, or null while none is. */
  selected: SlotAlternative | null;
  /** Reloads the request: after it is decided, or after a failure left the comparison out of date. */
  onChanged: () => void;
}

/**
 * Req 48: approve (with the group chosen above) or reject a pending request,
 * with an optional response note. Approval re-checks seats and clashes on the
 * server, so a group taken in the meantime is reported and the comparison
 * reloads.
 */
export function SlotChangeDecisionForm({
  request,
  selected,
  onChanged,
}: SlotChangeDecisionFormProps) {
  const { token } = useAuth();
  const [note, setNote] = React.useState("");
  const [isSaving, setIsSaving] = React.useState(false);
  const canApprove = request.comparison?.canApprove ?? false;

  const decide = async (decision: "APPROVED" | "REJECTED") => {
    if (!token) return;
    setIsSaving(true);
    try {
      await decideSlotChangeRequest(token, request.id, {
        decision,
        ...(decision === "APPROVED" && selected
          ? { replacementSlotId: selected.id }
          : {}),
        ...(note.trim() ? { note: note.trim() } : {}),
      });
      toast.success(
        decision === "APPROVED" && selected
          ? `Approved. ${request.student?.fullName} moves to group ${selected.groupNumber}.`
          : "Request rejected.",
      );
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Couldn't save the decision.",
      );
    } finally {
      setIsSaving(false);
      onChanged();
    }
  };

  const approveHint = !canApprove
    ? "This request can only be rejected."
    : selected
      ? `Approving moves the student to group ${selected.groupNumber}, and updates both groups' seats.`
      : "Choose a group above to approve.";

  return (
    <SectionCard title="Your decision">
      <div className="flex flex-col gap-3">
        <TextAreaField
          id={`response-note-${request.id}`}
          label="Response note (optional)"
          rows={3}
          maxLength={MAX_NOTE_LENGTH}
          value={note}
          disabled={isSaving}
          onChange={(event) => setNote(event.target.value)}
        />
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {approveHint}
        </p>
        <div className="flex flex-wrap justify-end gap-2">
          <Button
            variant="destructive"
            size="lg"
            disabled={isSaving}
            onClick={() => void decide("REJECTED")}
          >
            Reject
          </Button>
          <Button
            variant="approve"
            size="lg"
            disabled={isSaving || !canApprove || !selected}
            onClick={() => void decide("APPROVED")}
          >
            {isSaving ? "Saving…" : "Approve"}
          </Button>
        </div>
      </div>
    </SectionCard>
  );
}
