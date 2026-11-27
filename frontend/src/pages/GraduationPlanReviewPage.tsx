import { Check, X } from "lucide-react";
import * as React from "react";
import { useLocation, useParams } from "react-router";
import { toast } from "sonner";

import { Alert } from "@/components/Alert";
import { Dialog } from "@/components/Dialog";
import { IconLoader } from "@/components/IconLoader";
import { PageHeader } from "@/components/PageHeader";
import { TextAreaField } from "@/components/TextAreaField";
import { Button } from "@/components/ui/button";
import { formatMajor } from "@/features/advising-students/labels";
import {
  decideSubmittedPlan,
  fetchSubmission,
  type StudentGraduationPlan,
} from "@/features/graduation-plans/api";
import { PlanEditor } from "@/features/graduation-plans/components/PlanEditor";
import { PlanTitle } from "@/features/graduation-plans/components/PlanTitle";
import { useAuth } from "@/hooks/useAuth";
import { useFormSubmit } from "@/hooks/useFormSubmit";
import { ApiError } from "@/lib/api";
import { COORDINATOR_GRADUATION_PLANS_PATH } from "@/lib/routes";

type Outcome = "ACCEPTED" | "REJECTED";

/** Accept in the palette's green (sage), like the "Accepted" pill and box. */
const ACCEPT_BUTTON =
  "bg-[var(--jd-sage-600)] text-white hover:bg-[var(--jd-sage-700)] dark:bg-[var(--jd-sage-200)] dark:text-[var(--jd-sage-950)] dark:hover:bg-[var(--jd-sage-300)]";

/** Req 113: the coordinator reviews one submission of a plan and, while it awaits a decision, accepts or rejects it with a note. */
export function GraduationPlanReviewPage() {
  const { submissionId = "" } = useParams();
  // The student's name from the list, shown while the plan loads.
  const pendingTitle = (useLocation().state as { title?: string } | null)
    ?.title;
  const { token } = useAuth();
  const [data, setData] = React.useState<StudentGraduationPlan | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [attempt, setAttempt] = React.useState(0);
  const [selectedTermKey, setSelectedTermKey] = React.useState<string | null>(
    null,
  );
  // The decision being confirmed; null while the dialog is closed.
  const [outcome, setOutcome] = React.useState<Outcome | null>(null);
  const [note, setNote] = React.useState("");
  const [noteError, setNoteError] = React.useState<string | undefined>();
  const { isSaving, error: decideError, submit } = useFormSubmit();

  React.useEffect(() => {
    if (!token) return undefined;
    let isCancelled = false;
    fetchSubmission(token, submissionId)
      .then((result) => {
        if (!isCancelled) {
          setError(null);
          setData(result);
        }
      })
      .catch((e: unknown) => {
        if (!isCancelled)
          setError(
            e instanceof ApiError ? e.message : "Couldn't load the plan.",
          );
      });
    return () => {
      isCancelled = true;
    };
  }, [token, submissionId, attempt]);

  const open = (next: Outcome) => {
    setNote("");
    setNoteError(undefined);
    setOutcome(next);
  };

  const decide = () => {
    const plan = data?.plan;
    if (!token || !plan || !outcome) return;
    if (outcome === "REJECTED" && !note.trim()) {
      setNoteError("Say what the advisor needs to fix.");
      return;
    }
    void submit(async () => {
      await decideSubmittedPlan(token, plan.id, outcome, note.trim());
      toast.success(
        outcome === "ACCEPTED"
          ? "Plan accepted. The advisor and student can see it."
          : "Plan rejected. It's back with the advisor as a draft.",
      );
      setOutcome(null);
      setAttempt((current) => current + 1);
    });
  };

  const student = data?.student;
  const header = (center?: React.ReactNode, action?: React.ReactNode) => (
    <PageHeader
      backHref={COORDINATOR_GRADUATION_PLANS_PATH}
      backLabel="Back to graduation plans"
      title={
        student ? (
          <PlanTitle name={student.fullName} isProbation={data.isProbation} />
        ) : (
          (pendingTitle ?? "Graduation plan")
        )
      }
      description={
        student
          ? `${student.studentId ?? ""} · ${student.major ? formatMajor(student.major) : "No major"} · Semester ${student.currentSemester}`
          : undefined
      }
      center={center}
      action={action}
    />
  );

  const isAwaiting = data?.plan?.status === "SUBMITTED";

  return (
    <div className="flex flex-col gap-5">
      {!data?.plan && header()}
      {error && (
        <div className="flex flex-col items-start gap-3">
          <Alert>{error}</Alert>
          <Button
            variant="outline"
            size="lg"
            onClick={() => setAttempt((current) => current + 1)}
          >
            Try again
          </Button>
        </div>
      )}
      {!data && !error && (
        <div className="grid min-h-60 place-items-center">
          <IconLoader label="Loading plan" />
        </div>
      )}
      {data?.plan && (
        <PlanEditor
          key={`${data.plan.id}-${data.plan.status}-${attempt}`}
          data={data}
          isSaving={isSaving}
          errorMessage={null}
          savedAt={null}
          renderHeader={header}
          selectedTermKey={selectedTermKey}
          onSelectTerm={setSelectedTermKey}
          reviewActions={
            isAwaiting ? (
              <div className="flex flex-wrap items-center gap-2 xl:justify-end">
                <Button
                  type="button"
                  variant="destructive"
                  size="lg"
                  onClick={() => open("REJECTED")}
                >
                  <X data-icon="inline-start" aria-hidden="true" />
                  Reject
                </Button>
                <Button
                  type="button"
                  size="lg"
                  onClick={() => open("ACCEPTED")}
                  className={ACCEPT_BUTTON}
                >
                  <Check data-icon="inline-start" aria-hidden="true" />
                  Accept
                </Button>
              </div>
            ) : null
          }
        />
      )}

      <Dialog
        open={outcome !== null}
        onOpenChange={(next) => {
          if (!next && !isSaving) setOutcome(null);
        }}
        title={
          outcome === "ACCEPTED"
            ? "Accept graduation plan?"
            : "Reject graduation plan?"
        }
        subtitle={student?.fullName}
      >
        <div className="flex flex-col gap-4">
          <p className="text-sm text-muted-foreground">
            {outcome === "ACCEPTED"
              ? "This confirms the student can complete the remaining courses as planned. The plan becomes read-only, and the student can see it."
              : "The plan goes back to its advisor as a private draft, with your note, so they can correct it and submit it again."}
          </p>
          <TextAreaField
            id="plan-decision-note"
            label={
              outcome === "ACCEPTED"
                ? "Note to the advisor (optional)"
                : "What needs fixing"
            }
            value={note}
            maxLength={1000}
            rows={4}
            isRequired={outcome === "REJECTED"}
            error={noteError}
            onChange={(event) => {
              setNote(event.target.value);
              if (noteError) setNoteError(undefined);
            }}
          />
          <div aria-live="polite">
            {decideError && <Alert>{decideError}</Alert>}
          </div>
          <div className="flex flex-wrap justify-end gap-3">
            <Button
              variant="outline"
              disabled={isSaving}
              onClick={() => setOutcome(null)}
            >
              Cancel
            </Button>
            <Button
              variant={outcome === "REJECTED" ? "destructive" : "default"}
              // A rejection needs its note, so the button stays dimmed until one is written.
              disabled={isSaving || (outcome === "REJECTED" && !note.trim())}
              onClick={decide}
              className={outcome === "ACCEPTED" ? ACCEPT_BUTTON : undefined}
            >
              {isSaving
                ? "Working…"
                : outcome === "ACCEPTED"
                  ? "Accept plan"
                  : "Reject plan"}
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
