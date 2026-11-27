import { CheckCircle2 } from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { Alert } from "@/components/Alert";
import { DataTable, type DataTableColumn } from "@/components/DataTable";
import { Dialog } from "@/components/Dialog";
import { ListEmptyState } from "@/components/ListEmptyState";
import { ListPanel } from "@/components/ListPanel";
import { ResourceContent } from "@/components/ResourceContent";
import { SelectField } from "@/components/SelectField";
import { TextAreaField } from "@/components/TextAreaField";
import { Button } from "@/components/ui/button";
import { CourseName } from "@/features/academic-history";
import { useApiResource } from "@/hooks/useApiResource";
import { useAuth } from "@/hooks/useAuth";
import { useFormSubmit } from "@/hooks/useFormSubmit";
import { cn } from "@/lib/utils";

import {
  fetchStudentExitExam,
  requestExitExam,
  type ExitExamReason,
  type StudentExitExam,
} from "../api";
import { EXIT_EXAM_REASON_LABEL } from "../exitExamLabels";
import { ExitExamStatusPill } from "./ExitExamStatusPill";

type FailedCourse = StudentExitExam["failedCourses"][number];

const REASONS = Object.keys(EXIT_EXAM_REASON_LABEL) as ExitExamReason[];

/**
 * Req 108: the request form for the failed course chosen in the table, the one
 * that can't be repeated before graduation (any other failed course goes in the
 * plan). The advisor explains why it's the only one.
 */
function RequestDialog({
  open,
  onOpenChange,
  studentId,
  courses,
  initialCourseId,
  onRequested,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  studentId: string;
  courses: readonly FailedCourse[];
  /** The row the advisor clicked. */
  initialCourseId: string;
  onRequested: () => void;
}) {
  const { token } = useAuth();
  const { isSaving, error, submit } = useFormSubmit();
  const courseId = initialCourseId;
  const [reason, setReason] = React.useState<ExitExamReason>("NOT_OFFERED");
  const [explanation, setExplanation] = React.useState("");
  const [explanationError, setExplanationError] = React.useState<string>();
  const course = courses.find((c) => c.courseId === courseId) ?? courses[0];
  const hasOthers = courses.length > 1;

  const send = () => {
    if (!token) return;
    if (!explanation.trim()) {
      setExplanationError(
        hasOthers
          ? `Explain why ${course.courseCode} is the only failed course that can't be placed before graduation.`
          : `Explain why ${course.courseCode} can't be placed before graduation.`,
      );
      return;
    }
    void submit(async () => {
      await requestExitExam(token, studentId, {
        courseId: course.courseId,
        reason,
        explanation: explanation.trim(),
      });
      toast.success("Exit exam requested. The coordinator will decide.");
      onRequested();
    });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !isSaving) onOpenChange(false);
      }}
      title="Request an exit exam?"
      subtitle={`${course.courseCode} · ${course.name}`}
    >
      <div className="flex flex-col gap-4">
        <p className="text-sm text-muted-foreground">
          {hasOthers
            ? "Every other failed course still needs a term in the graduation plan, so explain why this is the only one that can't be placed before graduation. "
            : ""}
          The coordinator approves or rejects it. Once approved, the course
          needs no term in the plan. A student gets one exit exam.
        </p>
        <SelectField
          id="exit-exam-reason"
          label="Why it can't be placed"
          value={reason}
          onChange={(event) => setReason(event.target.value as ExitExamReason)}
        >
          {REASONS.map((key) => (
            <option key={key} value={key}>
              {EXIT_EXAM_REASON_LABEL[key]}
            </option>
          ))}
        </SelectField>
        <TextAreaField
          id="exit-exam-explanation"
          label="Explanation"
          value={explanation}
          maxLength={1000}
          rows={4}
          error={explanationError}
          onChange={(event) => {
            setExplanation(event.target.value);
            if (explanationError) setExplanationError(undefined);
          }}
        />
        <div aria-live="polite">{error && <Alert>{error}</Alert>}</div>
        <div className="flex flex-wrap justify-end gap-3">
          <Button
            variant="outline"
            disabled={isSaving}
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button disabled={isSaving} onClick={send}>
            {isSaving ? "Sending…" : "Request exit exam"}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}

/** Why no request can be made right now; null when one can. */
function blockedReason(state: StudentExitExam) {
  if (!state.isMine)
    return "Only the student's advisor can request an exit exam.";
  if (state.planLocked) {
    return "The graduation plan is already submitted, so an exit exam can't be requested now.";
  }
  return null;
}

/** What a failed course's exit exam looks like now: its latest request, if any. */
function latestFor(state: StudentExitExam, courseId: string) {
  return state.requests.find((r) => r.course.id === courseId) ?? null;
}

/** The row's exit-exam status: the latest request's pill and what it means for the plan. */
function StatusCell({
  course,
  state,
}: {
  course: FailedCourse;
  state: StudentExitExam;
}) {
  const request = latestFor(state, course.courseId);
  if (!request) {
    return <span className="text-muted-foreground">Not requested</span>;
  }
  const note = {
    PENDING: null,
    APPROVED: "Needs no term in the plan",
    REJECTED: "Needs a term in the plan",
  }[request.status];
  return (
    <div className="flex flex-col items-start gap-1">
      <ExitExamStatusPill status={request.status} />
      {note && <span className="text-sm text-muted-foreground">{note}</span>}
    </div>
  );
}

/**
 * Req 108: the Exit exam tab of an advising student, laid out like Mandatory
 * courses: the failed courses left, each with its exit-exam status (Req 109)
 * and, for the student's advisor, a Request exit exam action. One exit exam per
 * student, for the course that can't be repeated before graduation; a rejected
 * course needs a term and can't be asked for again, so one table is enough.
 */
export function ExitExamView({ studentId }: { studentId: string }) {
  const resource = useApiResource(fetchStudentExitExam, studentId);
  const [requestFor, setRequestFor] = React.useState<string | null>(null);

  return (
    <ResourceContent
      state={resource.state}
      onRetry={resource.reload}
      loadingLabel="Loading the exit exam"
    >
      {(state) => {
        const { failedCourses, requests } = state;
        const hasOpenRequest = requests.some(
          (r) => r.status === "PENDING" || r.status === "APPROVED",
        );
        const blocked = blockedReason(state);
        // A rejected course needs a term, so only the others can be asked for.
        const askable = failedCourses.filter((c) => !c.wasRejected);
        const canAsk = !hasOpenRequest && blocked === null;
        const columns: readonly DataTableColumn<FailedCourse>[] = [
          {
            key: "course",
            header: "Course",
            isRowHeader: true,
            cell: (course) => <CourseName {...course} />,
          },
          {
            key: "credits",
            header: "Credit hours",
            className: "tabular-nums",
            cell: (course) => course.creditHours,
          },
          {
            key: "status",
            header: "Status",
            isCardAside: true,
            cell: (course) => <StatusCell course={course} state={state} />,
          },
          {
            key: "action",
            // Announced to screen readers; the row action needs no visible heading, as in the other tables.
            header: "Request",
            isHeaderHidden: true,
            className: "w-56 text-center",
            cell: (course) =>
              canAsk &&
              !course.wasRejected &&
              !latestFor(state, course.courseId) ? (
                <Button
                  size="lg"
                  onClick={() => setRequestFor(course.courseId)}
                >
                  Request exit exam
                  <span className="sr-only"> for {course.courseCode}</span>
                </Button>
              ) : null,
          },
        ];

        return (
          <div className="flex min-h-0 flex-1 flex-col gap-5">
            <ListPanel
              title="Failed courses"
              // With none, the empty state below says it all.
              isTitleVisible={failedCourses.length > 0}
              className={cn(failedCourses.length === 0 && "flex-1")}
              description={
                failedCourses.length > 0
                  ? "One exit exam per student, for the failed course that can't be repeated before graduation. The others need a term in the graduation plan."
                  : undefined
              }
              aside={
                failedCourses.length > 0 && blocked && !hasOpenRequest ? (
                  <span className="text-sm text-muted-foreground">
                    {blocked}
                  </span>
                ) : undefined
              }
            >
              {failedCourses.length === 0 ? (
                <ListEmptyState
                  size="page"
                  icon={CheckCircle2}
                  message="No failed courses, so an exit exam doesn't apply."
                />
              ) : (
                <DataTable
                  caption="Failed courses and their exit exam"
                  columns={columns}
                  rows={failedCourses}
                  getRowKey={(course) => course.courseId}
                  minWidthClass="min-w-[40rem]"
                />
              )}
            </ListPanel>

            {requestFor && askable.length > 0 && (
              <RequestDialog
                key={requestFor}
                open
                onOpenChange={(open) => {
                  if (!open) setRequestFor(null);
                }}
                studentId={studentId}
                courses={failedCourses}
                initialCourseId={requestFor}
                onRequested={() => {
                  setRequestFor(null);
                  resource.reload();
                }}
              />
            )}
          </div>
        );
      }}
    </ResourceContent>
  );
}
