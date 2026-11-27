import { toast } from "sonner";

import { SectionCard } from "@/components/SectionCard";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import type { ResourceState } from "@/hooks/useApiResource";
import { useFormSubmit } from "@/hooks/useFormSubmit";

import { markScheduleReady } from "../api";
import type { ScheduleValidation } from "../types";
import { VALIDATION_STATUS_ID } from "./ScheduleValidationSummary";

interface MarkReadyFormProps {
  studentId: string;
  /** The draft's validation; the button is enabled only when it has no issues. */
  validation: ResourceState<ScheduleValidation>;
  /** Called once the draft is ready, so the schedule can reload. */
  onMarked: () => void;
  /** Renders the button alone, at the end of the validation status line, which gives the reason when it's blocked. */
  embedded?: boolean;
}

/**
 * Lets an advisor or coordinator release a completed, valid draft to the
 * student as Ready for Student Review. The server re-checks everything, so a
 * change since the last check is still caught.
 */
export function MarkReadyForm({
  studentId,
  validation,
  onMarked,
  embedded = false,
}: MarkReadyFormProps) {
  const { token } = useAuth();
  const { isSaving, submit } = useFormSubmit();
  const issueCount =
    validation.status === "ready" ? validation.data.issues.length : 0;
  const isBlocked = validation.status !== "ready" || issueCount > 0;
  const blockedReason =
    validation.status === "loading"
      ? "Checking the schedule…"
      : validation.status === "error"
        ? "The schedule couldn't be checked, so it can't be marked ready yet."
        : issueCount > 0
          ? `Fix the ${issueCount} ${issueCount === 1 ? "issue" : "issues"} listed above first.`
          : null;

  const handleClick = () => {
    if (!token || isBlocked) return;
    void submit(async () => {
      try {
        await markScheduleReady(token, studentId);
      } catch (caught) {
        toast.error(
          caught instanceof Error ? caught.message : "Could not mark ready.",
        );
        return;
      }
      toast.success("Draft marked ready for student review.");
      onMarked();
    });
  };

  if (embedded) {
    return (
      <Button
        onClick={handleClick}
        disabled={isSaving || isBlocked}
        aria-describedby={isBlocked ? VALIDATION_STATUS_ID : undefined}
      >
        {isSaving ? "Marking…" : "Mark ready for student review"}
      </Button>
    );
  }

  return (
    <SectionCard title="Release to the student" className="shrink-0">
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <Button
            onClick={handleClick}
            disabled={isSaving || isBlocked}
            aria-describedby={
              blockedReason ? "mark-ready-blocked-reason" : undefined
            }
          >
            {isSaving ? "Marking…" : "Mark ready for student review"}
          </Button>
          {blockedReason && (
            <p
              id="mark-ready-blocked-reason"
              className="text-sm text-muted-foreground"
            >
              {blockedReason}
            </p>
          )}
        </div>
      </div>
    </SectionCard>
  );
}
