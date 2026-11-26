import * as React from "react";
import { useLocation, useParams } from "react-router";

import { Alert } from "@/components/Alert";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { IconLoader } from "@/components/IconLoader";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { formatMajor } from "@/features/advising-students/labels";
import {
  deleteStudentPlan,
  fetchStudentPlan,
  saveStudentPlan,
  submitStudentPlan,
  type PlanDraft,
  type StudentGraduationPlan,
} from "@/features/graduation-plans/api";
import { PlanEditor } from "@/features/graduation-plans/components/PlanEditor";
import { PlanTitle } from "@/features/graduation-plans/components/PlanTitle";
import { useAuth } from "@/hooks/useAuth";
import { ApiError } from "@/lib/api";
import { GRADUATION_PLANS_PATH } from "@/lib/routes";

/** Reqs 103-107: create a student's graduation plan, edit, delete or submit the private draft. */
export function GraduationPlanEditorPage() {
  const { studentId = "" } = useParams();
  // The student's name from the list, shown while the plan loads.
  const pendingTitle = (useLocation().state as { title?: string } | null)
    ?.title;
  const { token } = useAuth();
  const [data, setData] = React.useState<StudentGraduationPlan | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [saveError, setSaveError] = React.useState<string | null>(null);
  const [isSaving, setIsSaving] = React.useState(false);
  const [attempt, setAttempt] = React.useState(0);
  const [saveMessage, setSaveMessage] = React.useState<string | null>(null);
  const [savedAt, setSavedAt] = React.useState<number | null>(null);
  const [isConfirmingDelete, setIsConfirmingDelete] = React.useState(false);
  const [isDeleting, setIsDeleting] = React.useState(false);
  const [deleteError, setDeleteError] = React.useState<string | null>(null);
  // The assignments waiting for the submit confirmation; null when it's closed.
  const [toSubmit, setToSubmit] = React.useState<PlanDraft | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  // Lives here so the editor, remounted after a save, stays on the same term.
  const [selectedTermKey, setSelectedTermKey] = React.useState<string | null>(
    null,
  );

  React.useEffect(() => {
    if (!token) return undefined;
    let isCancelled = false;
    fetchStudentPlan(token, studentId)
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
  }, [token, studentId, attempt]);

  const save = async (draft: PlanDraft) => {
    if (!token || !data) return;
    setIsSaving(true);
    setSaveError(null);
    setSaveMessage(null);
    try {
      const { plan } = await saveStudentPlan(
        token,
        studentId,
        draft,
        data.plan === null,
      );
      // Reload so the editor starts from what the server saved.
      setData({ ...data, plan });
      setAttempt((current) => current + 1);
      setSavedAt(Date.now());
      setSaveMessage(
        data.plan === null
          ? "Draft created. Only you can see it."
          : "Draft saved. Only you can see it.",
      );
    } catch (e) {
      setSaveError(
        e instanceof ApiError ? e.message : "Couldn't save the plan.",
      );
    } finally {
      setIsSaving(false);
    }
  };

  const submitPlan = async () => {
    if (!token || !data || !toSubmit) return;
    setIsSubmitting(true);
    setSubmitError(null);
    setSaveMessage(null);
    try {
      const { plan } = await submitStudentPlan(token, studentId, toSubmit);
      setToSubmit(null);
      setData({ ...data, plan });
      setAttempt((current) => current + 1);
      setSaveMessage("Plan submitted. The coordinator can now review it.");
    } catch (e) {
      setSubmitError(
        e instanceof ApiError ? e.message : "Couldn't submit the plan.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const deleteDraft = async () => {
    if (!token || !data) return;
    setIsDeleting(true);
    setDeleteError(null);
    try {
      await deleteStudentPlan(token, studentId);
      setIsConfirmingDelete(false);
      setData({ ...data, plan: null });
      setSavedAt(null);
      setAttempt((current) => current + 1);
      setSaveMessage("Draft deleted.");
    } catch (e) {
      setDeleteError(
        e instanceof ApiError ? e.message : "Couldn't delete the draft.",
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const student = data?.student;
  const header = (center?: React.ReactNode, action?: React.ReactNode) => (
    <PageHeader
      backHref={GRADUATION_PLANS_PATH}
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

  return (
    <div className="flex flex-col gap-5">
      {!data && header()}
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
      {saveMessage && <Alert variant="success">{saveMessage}</Alert>}
      {data && (
        <PlanEditor
          // A new key after each save remounts the editor with the saved courses.
          key={`${data.plan?.id ?? "new"}-${attempt}`}
          data={data}
          isSaving={isSaving}
          errorMessage={saveError}
          savedAt={savedAt}
          onSave={save}
          onSubmit={(draft) => {
            setSubmitError(null);
            setToSubmit(draft);
          }}
          renderHeader={header}
          selectedTermKey={selectedTermKey}
          onSelectTerm={setSelectedTermKey}
          onDelete={() => {
            setDeleteError(null);
            setIsConfirmingDelete(true);
          }}
        />
      )}
      <ConfirmDialog
        open={toSubmit !== null}
        onOpenChange={(open) => {
          if (!open) setToSubmit(null);
        }}
        title="Submit graduation plan?"
        description={`The plan for ${student?.fullName ?? "this student"} goes to the coordinator for a decision. It can't be changed or deleted while it waits.`}
        confirmLabel="Submit plan"
        confirmVariant="default"
        isBusy={isSubmitting}
        error={submitError}
        onConfirm={() => void submitPlan()}
      />
      <ConfirmDialog
        open={isConfirmingDelete}
        onOpenChange={setIsConfirmingDelete}
        title="Delete draft plan?"
        description={`The draft graduation plan for ${student?.fullName ?? "this student"} will be deleted. This can't be undone.`}
        confirmLabel="Delete draft"
        isBusy={isDeleting}
        error={deleteError}
        onConfirm={() => void deleteDraft()}
      />
    </div>
  );
}
