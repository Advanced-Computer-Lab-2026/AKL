import * as React from "react";
import { toast } from "sonner";

import { Dialog } from "@/components/Dialog";
import { SelectField } from "@/components/SelectField";
import { TextField } from "@/components/TextField";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useFormSubmit } from "@/hooks/useFormSubmit";
import { cn } from "@/lib/utils";

import { requestMandatoryRemoval } from "../api";
import type { MandatoryCourse, RemovalReason } from "../types";

export const REMOVAL_REASON_LABEL: Record<RemovalReason, string> = {
  MAKEUP_ELIGIBILITY: "First- or second-makeup eligibility",
  DEFERRAL_OVER_157_HOURS: "Deferral: over 157 completed hours",
  DEFERRAL_RESTRICTED_PAIR: "Deferral: restricted CS, Math, or Physics pair",
};

const REMOVAL_REASONS: readonly RemovalReason[] = [
  "MAKEUP_ELIGIBILITY",
  "DEFERRAL_OVER_157_HOURS",
  "DEFERRAL_RESTRICTED_PAIR",
];

function pickInitialReason(
  course: MandatoryCourse,
  rejectedReason?: RemovalReason,
): RemovalReason {
  const eligibility = course.reasonEligibility;
  if (rejectedReason && eligibility?.[rejectedReason]?.allowed !== false) {
    return rejectedReason;
  }
  const firstAllowed = REMOVAL_REASONS.find(
    (candidate) => eligibility?.[candidate]?.allowed === true,
  );
  return firstAllowed ?? rejectedReason ?? "MAKEUP_ELIGIBILITY";
}

interface RemovalRequestDialogProps {
  studentId: string;
  course: MandatoryCourse;
  /** After a rejection: the dialog opens as a resubmission, starting from the earlier reason. */
  rejectedReason?: RemovalReason;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Called after the request is saved, so the list can reload. */
  onRequested: () => void;
}

/** An advisor asks to remove a mandatory course and gives the reason. */
export function RemovalRequestDialog({
  studentId,
  course,
  rejectedReason,
  open,
  onOpenChange,
  onRequested,
}: RemovalRequestDialogProps) {
  const { token } = useAuth();
  const { isSaving, error, submit, reset } = useFormSubmit();
  const [reason, setReason] = React.useState<RemovalReason>(() =>
    pickInitialReason(course, rejectedReason),
  );
  const [note, setNote] = React.useState("");

  // Each time the dialog opens, or its course or earlier reason changes, the form starts over.
  const openedFor = open ? `${course.courseId} ${rejectedReason ?? ""}` : null;
  const [startedFor, setStartedFor] = React.useState(openedFor);
  if (startedFor !== openedFor) {
    setStartedFor(openedFor);
    if (openedFor !== null) {
      setReason(pickInitialReason(course, rejectedReason));
      setNote("");
      reset();
    }
  }

  const eligibility = course.reasonEligibility?.[reason];
  const hasAnyAllowedReason = course.reasonEligibility
    ? REMOVAL_REASONS.some((r) => course.reasonEligibility?.[r]?.allowed)
    : true;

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
          caught instanceof Error
            ? caught.message
            : "Could not send the request.",
        );
        throw caught;
      }
      toast.success(
        `Removal of ${course.courseCode} ${rejectedReason ? "resubmitted" : "requested"}.`,
      );
      onOpenChange(false);
      onRequested();
    });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      overline={course.courseCode}
      title={rejectedReason ? "Resubmit removal request" : "Request removal"}
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <SelectField
          id="removal-reason"
          label="Reason"
          value={reason}
          onChange={(event) => {
            setReason(event.target.value as RemovalReason);
            reset();
          }}
        >
          {REMOVAL_REASONS.map((value) => {
            const allowed = course.reasonEligibility?.[value]?.allowed;
            return (
              <option key={value} value={value}>
                {REMOVAL_REASON_LABEL[value]}
                {allowed === false ? " (Not applicable)" : ""}
              </option>
            );
          })}
        </SelectField>
        {eligibility && (
          <p
            className={cn(
              "rounded-lg border px-3 py-2 text-xs",
              eligibility.allowed
                ? "border-border bg-muted/50 text-foreground"
                : "border-destructive/30 bg-destructive/10 text-destructive",
            )}
          >
            {eligibility.hint}
          </p>
        )}
        <TextField
          id="removal-note"
          label="Note (optional)"
          maxLength={1000}
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
        {error && (
          <div
            role="alert"
            className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-sm text-destructive"
          >
            {error}
          </div>
        )}
        <div className="flex flex-wrap justify-end gap-3">
          <Button
            type="button"
            variant="outline"
            disabled={isSaving}
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={
              isSaving ||
              !hasAnyAllowedReason ||
              eligibility?.allowed === false
            }
          >
            {isSaving
              ? "Sending…"
              : rejectedReason
                ? "Resubmit request"
                : "Send request"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
