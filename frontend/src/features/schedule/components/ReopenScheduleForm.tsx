import * as React from "react";
import { toast } from "sonner";

import { Alert } from "@/components/Alert";
import { Dialog } from "@/components/Dialog";
import { SectionCard } from "@/components/SectionCard";
import { TextAreaField } from "@/components/TextAreaField";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useFormSubmit } from "@/hooks/useFormSubmit";

import { reopenSchedule } from "../api";

/** The server's limit for the reason. */
const MAX_REASON_LENGTH = 2000;

interface ReopenScheduleFormProps {
  studentId: string;
  /** Called once reopened, so the schedule can reload as a draft. */
  onReopened: () => void;
}

/**
 * Req 82: an advisor or coordinator reopens a processed advising schedule
 * with a required reason. It returns to Draft and is hidden from the student
 * until it is completed, validated and marked ready again.
 */
export function ReopenScheduleForm({
  studentId,
  onReopened,
}: ReopenScheduleFormProps) {
  const { token } = useAuth();
  const [isOpen, setIsOpen] = React.useState(false);
  const [reason, setReason] = React.useState("");
  const [reasonError, setReasonError] = React.useState<string>();
  const { isSaving, error, fieldErrors, submit, reset } = useFormSubmit();

  const open = () => {
    reset();
    setReason("");
    setReasonError(undefined);
    setIsOpen(true);
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!token) return;
    const note = reason.trim();
    if (!note) {
      setReasonError("Enter why the schedule is being reopened.");
      return;
    }
    setReasonError(undefined);
    void submit(async () => {
      await reopenSchedule(token, studentId, note);
      setIsOpen(false);
      toast.success("Schedule reopened. It is a draft again.");
      onReopened();
    });
  };

  return (
    <SectionCard title="Reopen schedule" className="shrink-0">
      <div className="flex flex-col gap-4">
        <p className="text-sm text-muted-foreground">
          Returns this processed schedule to Draft so it can be changed. The
          student stops seeing it until it is completed, validated and marked
          ready for review again.
        </p>
        <Button className="self-start" onClick={open}>
          Reopen schedule
        </Button>
      </div>

      <Dialog
        open={isOpen}
        onOpenChange={(next) => !isSaving && setIsOpen(next)}
        title="Reopen this schedule?"
        subtitle="The schedule goes back to Draft and is hidden from the student. Their enrollment in its courses is removed until it is processed again."
      >
        <form
          className="flex flex-col gap-4"
          onSubmit={handleSubmit}
          noValidate
        >
          <TextAreaField
            id="reopen-reason"
            label="Reason"
            rows={4}
            required
            maxLength={MAX_REASON_LENGTH}
            value={reason}
            error={
              reasonError ??
              (Array.isArray(fieldErrors.note)
                ? fieldErrors.note.join(" ")
                : fieldErrors.note)
            }
            disabled={isSaving}
            onChange={(event) => setReason(event.target.value)}
          />
          <div aria-live="polite">{error && <Alert>{error}</Alert>}</div>
          <div className="flex flex-wrap justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              disabled={isSaving}
              onClick={() => setIsOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSaving}>
              {isSaving ? "Reopening…" : "Reopen schedule"}
            </Button>
          </div>
        </form>
      </Dialog>
    </SectionCard>
  );
}
