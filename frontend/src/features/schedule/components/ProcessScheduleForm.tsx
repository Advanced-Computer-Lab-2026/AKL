import * as React from "react";
import { toast } from "sonner";

import { Alert } from "@/components/Alert";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { SectionCard } from "@/components/SectionCard";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import type { ResourceState } from "@/hooks/useApiResource";
import { useFormSubmit } from "@/hooks/useFormSubmit";

import { processSchedule } from "../api";
import type { ScheduleValidation } from "../types";

interface ProcessScheduleFormProps {
  studentId: string;
  /** Processing is offered only when this has no issues. */
  validation: ResourceState<ScheduleValidation>;
  /** Called once processed, so the schedule can reload. */
  onProcessed: () => void;
  /** Renders without its own card, to sit inside the validation card. */
  embedded?: boolean;
}

/**
 * Finalizes a Ready for Student Review advising schedule after a confirmation.
 * Blocked while any validation issue remains, which includes a pending
 * slot-change request or an unresolved approval or payment choice. The server
 * re-checks all of it when processing.
 */
export function ProcessScheduleForm({
  studentId,
  validation,
  onProcessed,
  embedded = false,
}: ProcessScheduleFormProps) {
  const { token } = useAuth();
  const [isConfirming, setIsConfirming] = React.useState(false);
  const { isSaving, error, submit, reset } = useFormSubmit();
  const issueCount =
    validation.status === "ready" ? validation.data.issues.length : 0;
  const isBlocked = validation.status !== "ready" || issueCount > 0;
  const blockedReason =
    validation.status === "loading"
      ? "Checking the schedule…"
      : validation.status === "error"
        ? "The schedule couldn't be checked, so it can't be processed yet."
        : issueCount > 0
          ? `Resolve the ${issueCount} ${issueCount === 1 ? "issue" : "issues"} listed above first.`
          : null;

  const handleConfirm = () => {
    if (!token) return;
    void submit(async () => {
      await processSchedule(token, studentId);
      setIsConfirming(false);
      toast.success("Schedule processed. It is now final.");
      onProcessed();
    });
  };

  const body = (
    <>
      <div className="flex flex-col gap-4">
        <p className="text-sm text-muted-foreground">
          Finalizes this schedule: the student is enrolled in its courses, and
          they can view and download it but can no longer request slot changes.
          Blocked while a slot-change request is pending or an approval or
          payment choice is unresolved.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <Button
            onClick={() => {
              reset();
              setIsConfirming(true);
            }}
            disabled={isBlocked}
            aria-describedby={
              blockedReason ? "process-blocked-reason" : undefined
            }
          >
            Process schedule
          </Button>
          {blockedReason && (
            <p
              id="process-blocked-reason"
              className="text-sm text-muted-foreground"
            >
              {blockedReason}
            </p>
          )}
        </div>
        {!isConfirming && error && <Alert>{error}</Alert>}
      </div>

      <ConfirmDialog
        open={isConfirming}
        onOpenChange={setIsConfirming}
        title="Process this schedule?"
        description="The schedule becomes final and the student is enrolled in its courses. The student can no longer request slot changes. An advisor or coordinator can reopen it, with a reason."
        confirmLabel={isSaving ? "Processing…" : "Process schedule"}
        confirmVariant="default"
        isBusy={isSaving}
        error={error}
        onConfirm={handleConfirm}
      />
    </>
  );
  return embedded ? (
    body
  ) : (
    <SectionCard title="Process schedule" className="shrink-0">
      {body}
    </SectionCard>
  );
}
