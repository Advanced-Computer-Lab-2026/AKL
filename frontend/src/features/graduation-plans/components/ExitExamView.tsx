import * as React from "react";
import { toast } from "sonner";

import { Alert } from "@/components/Alert";
import { DataTable, type DataTableColumn } from "@/components/DataTable";
import { Dialog } from "@/components/Dialog";
import { ListEmptyState } from "@/components/ListEmptyState";
import { ListPanel } from "@/components/ListPanel";
import { ResourceContent } from "@/components/ResourceContent";
import { SectionCard } from "@/components/SectionCard";
import { SelectField } from "@/components/SelectField";
import { TextAreaField } from "@/components/TextAreaField";
import { Button } from "@/components/ui/button";
import { useApiResource } from "@/hooks/useApiResource";
import { useAuth } from "@/hooks/useAuth";
import { useFormSubmit } from "@/hooks/useFormSubmit";
import { formatDate } from "@/lib/dateTime";

import {
  fetchStudentExitExam,
  requestExitExam,
  type ExitExam,
  type ExitExamReason,
  type StudentExitExam,
} from "../api";
import { EXIT_EXAM_REASON_LABEL } from "../exitExamLabels";
import { ExitExamStatusPill } from "./ExitExamStatusPill";

type FailedCourse = StudentExitExam["failedCourses"][number];

const REASONS = Object.keys(EXIT_EXAM_REASON_LABEL) as ExitExamReason[];

/** Req 108: the request form, for the student's one failed course. */
function RequestDialog({
  open,
  onOpenChange,
  studentId,
  course,
  onRequested,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  studentId: string;
  course: FailedCourse;
  onRequested: () => void;
}) {
  const { token } = useAuth();
  const { isSaving, error, submit } = useFormSubmit();
  const [reason, setReason] = React.useState<ExitExamReason>("NOT_OFFERED");
  const [explanation, setExplanation] = React.useState("");
  const [explanationError, setExplanationError] = React.useState<string>();

  const send = () => {
    if (!token) return;
    if (!explanation.trim()) {
      setExplanationError(
        `Explain why ${course.courseCode} can't be repeated before graduation.`,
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
          The coordinator approves or rejects it. Once approved,{" "}
          {course.courseCode} needs no term in the graduation plan. A student
          gets one exit exam.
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

const COLUMNS: readonly DataTableColumn<ExitExam>[] = [
  {
    key: "course",
    header: "Course",
    isRowHeader: true,
    cell: ({ course }) => (
      <div className="min-w-0">
        <span className="font-semibold whitespace-nowrap">
          {course.courseCode}
        </span>
        <p className="text-sm text-muted-foreground">{course.name}</p>
      </div>
    ),
  },
  {
    key: "requested",
    header: "Requested",
    className: "text-sm whitespace-nowrap tabular-nums",
    cell: ({ createdAt, requestedBy }) => (
      <>
        {formatDate(createdAt)}
        {requestedBy && (
          <span className="block text-muted-foreground">
            {requestedBy.fullName}
          </span>
        )}
      </>
    ),
  },
  {
    key: "reason",
    header: "Reason",
    className: "text-sm",
    cell: ({ reason, explanation }) => (
      <div className="min-w-0 max-w-md">
        <span className="font-semibold">{EXIT_EXAM_REASON_LABEL[reason]}</span>
        <p className="whitespace-pre-line text-muted-foreground">
          {explanation}
        </p>
      </div>
    ),
  },
  {
    key: "status",
    header: "Status",
    isCardAside: true,
    cell: ({ status }) => <ExitExamStatusPill status={status} />,
  },
  {
    key: "response",
    header: "Coordinator's response",
    className: "text-sm",
    cell: ({ status, responseNote, decidedAt }) =>
      status === "PENDING" ? (
        <span className="text-muted-foreground">Awaiting a decision</span>
      ) : (
        <div className="min-w-0 max-w-sm">
          {responseNote || (
            <span className="text-muted-foreground">No note</span>
          )}
          {decidedAt && (
            <span className="block text-muted-foreground tabular-nums">
              {formatDate(decidedAt)}
            </span>
          )}
        </div>
      ),
  },
];

/** Where the student stands now, and the request action when there is one. */
function CurrentState({
  state,
  studentId,
  onRequested,
}: {
  state: StudentExitExam;
  studentId: string;
  onRequested: () => void;
}) {
  const [isOpen, setIsOpen] = React.useState(false);
  const { failedCourses, request } = state;
  const isOpenRequest =
    request?.status === "PENDING" || request?.status === "APPROVED";
  const only = failedCourses.length === 1 ? failedCourses[0] : null;
  const blocked = blockedReason(state);
  const canAsk = only !== null && !isOpenRequest && blocked === null;

  return (
    <div className="flex flex-col gap-3">
      {request?.status === "PENDING" && (
        <p className="text-sm">
          The request for{" "}
          <span className="font-semibold">{request.course.courseCode}</span> is
          waiting for the coordinator&apos;s decision.
        </p>
      )}
      {request?.status === "APPROVED" && (
        <p className="text-sm">
          <span className="font-semibold">{request.course.courseCode}</span> is
          covered by the approved exit exam, so it needs no term in the
          graduation plan.
        </p>
      )}
      {!isOpenRequest && failedCourses.length === 0 && (
        <p className="text-sm text-muted-foreground">
          No failed course left, so an exit exam doesn&apos;t apply.
        </p>
      )}
      {!isOpenRequest && failedCourses.length > 1 && (
        <p className="text-sm">
          {failedCourses.length} failed courses left:{" "}
          <span className="font-semibold">
            {failedCourses.map((c) => c.courseCode).join(", ")}
          </span>
          .{" "}
          <span className="text-muted-foreground">
            An exit exam is only for a student with exactly one failed course
            left, so each needs a term in the graduation plan.
          </span>
        </p>
      )}
      {!isOpenRequest && only && (
        <p className="text-sm">
          {request?.status === "REJECTED" ? (
            <>
              The last request was rejected, so{" "}
              <span className="font-semibold">{only.courseCode}</span> needs a
              term in the graduation plan, or a new request.
            </>
          ) : (
            <>
              <span className="font-semibold">{only.courseCode}</span>{" "}
              {only.name} is the only failed course left.{" "}
              <span className="text-muted-foreground">
                If it can&apos;t be repeated before graduation, an exit exam can
                take its place.
              </span>
            </>
          )}
        </p>
      )}
      {only && !isOpenRequest && blocked && (
        <p className="text-sm text-muted-foreground">{blocked}</p>
      )}
      {canAsk && only && (
        <>
          <div>
            <Button variant="outline" onClick={() => setIsOpen(true)}>
              {request?.status === "REJECTED"
                ? "Request again"
                : "Request exit exam"}
            </Button>
          </div>
          <RequestDialog
            key={String(isOpen)}
            open={isOpen}
            onOpenChange={setIsOpen}
            studentId={studentId}
            course={only}
            onRequested={() => {
              setIsOpen(false);
              onRequested();
            }}
          />
        </>
      )}
    </div>
  );
}

/**
 * Req 108: the Exit exam tab of an advising student. On top, where the student
 * stands: one failed course left, the advisor may request an exit exam for it;
 * none or more than one, it doesn't apply and the card says why. Below, every
 * request with the coordinator's response (Req 109), newest first.
 */
export function ExitExamView({ studentId }: { studentId: string }) {
  const resource = useApiResource(fetchStudentExitExam, studentId);

  return (
    <ResourceContent
      state={resource.state}
      onRetry={resource.reload}
      loadingLabel="Loading the exit exam"
    >
      {(state) => (
        <div className="flex flex-col gap-5">
          <SectionCard
            title="Exit exam"
            aside={
              state.request ? (
                <ExitExamStatusPill status={state.request.status} />
              ) : undefined
            }
          >
            <CurrentState
              state={state}
              studentId={studentId}
              onRequested={resource.reload}
            />
          </SectionCard>
          <ListPanel
            title="Requests"
            description={`${state.requests.length} ${state.requests.length === 1 ? "request" : "requests"}`}
          >
            {state.requests.length === 0 ? (
              <ListEmptyState message="No exit-exam requests yet." />
            ) : (
              <DataTable
                caption="Exit-exam requests"
                columns={COLUMNS}
                rows={state.requests}
                getRowKey={(request) => request.id}
                minWidthClass="min-w-[56rem]"
              />
            )}
          </ListPanel>
        </div>
      )}
    </ResourceContent>
  );
}
