import * as React from "react";
import { toast } from "sonner";

import { Dialog } from "@/components/Dialog";
import { SelectField } from "@/components/SelectField";
import { TextField } from "@/components/TextField";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useFormSubmit } from "@/hooks/useFormSubmit";

import { requestMandatoryRemoval } from "../api";
import type { MandatoryCourse, RemovalReason } from "../types";

export const REMOVAL_REASON_LABEL: Record<RemovalReason, string> = {
  MAKEUP_ELIGIBILITY: "Eligible for a makeup exam",
  DEFERRAL_OVER_157_HOURS: "Deferral: over 157 completed hours",
  DEFERRAL_RESTRICTED_PAIR: "Deferral: restricted subject pair",
};

interface RemovalRequestDialogProps {
  studentId: string;
  course: MandatoryCourse;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Called after the request is saved, so the list can reload. */
  onRequested: () => void;
}

/** An advisor asks to remove a mandatory course and gives the reason. */
export function RemovalRequestDialog({
  studentId,
  course,
  open,
  onOpenChange,
  onRequested,
}: RemovalRequestDialogProps) {
  const { token } = useAuth();
  const { isSaving, submit } = useFormSubmit();
  const [reason, setReason] = React.useState<RemovalReason>("MAKEUP_ELIGIBILITY");
  const [note, setNote] = React.useState("");

  const handleSubmit = (event: React.SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!token) return;
    void submit(async () => {
      try {
        await requestMandatoryRemoval(token, studentId, course.courseId, {
          reason,
          note: note.trim() || undefined,
        });
      } catch (caught) {
        toast.error(
          caught instanceof Error ? caught.message : "Could not send the request.",
        );
        return;
      }
      toast.success(`Removal of ${course.courseCode} requested.`);
      onOpenChange(false);
      onRequested();
    });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      overline={course.courseCode}
      title="Request removal"
      subtitle="A coordinator approves or rejects the request. The course stays mandatory until then."
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <SelectField
          id="removal-reason"
          label="Reason"
          value={reason}
          onChange={(event) => setReason(event.target.value as RemovalReason)}
        >
          {Object.entries(REMOVAL_REASON_LABEL).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </SelectField>
        <TextField
          id="removal-note"
          label="Note (optional)"
          maxLength={1000}
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
        <div className="flex flex-wrap justify-end gap-3">
          <Button
            type="button"
            variant="outline"
            disabled={isSaving}
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={isSaving}>
            {isSaving ? "Sending…" : "Send request"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
