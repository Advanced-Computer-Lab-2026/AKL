import { CalendarOff } from "lucide-react";
import * as React from "react";
import { Link, useParams } from "react-router";

import { ListEmptyState } from "@/components/ListEmptyState";
import { Alert } from "@/components/Alert";
import { IconLoader } from "@/components/IconLoader";
import { BachelorProjectCard } from "@/features/bachelor-project";
import {
  AssignTemplateForm,
  fetchScheduleValidation,
  fetchStudentSchedule,
  MarkReadyForm,
  ProcessScheduleForm,
  ReopenScheduleForm,
  ScheduleValidationCard,
  StudentScheduleView,
  SlotChangeRequestsPanel,
  type ScheduleValidation,
  type ScheduleView,
} from "@/features/schedule";
import { fetchDirectoryStudent } from "@/features/student-directory/api";
import { useApiResource, type ResourceState } from "@/hooks/useApiResource";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { RequestExtraHoursButton } from "@/features/extra-hours";

interface ReviewPanelProps {
  studentId: string;
  validation: ResourceState<ScheduleValidation>;
  onRecheck: () => void;
  /** A draft (not yet released) can be marked ready. */
  canMarkReady: boolean;
  /** Ready for Student Review: can be processed. */
  canProcess: boolean;
  /** After marking ready or processing: reload the schedule. */
  onChanged: () => void;
}

/** Validation issues, and the next step (mark ready / process) enabled only once there are none. */
function ReviewPanel({
  studentId,
  validation,
  onRecheck,
  canMarkReady,
  canProcess,
  onChanged,
}: ReviewPanelProps) {
  return (
    <>
      <ScheduleValidationCard
        state={validation}
        onRecheck={onRecheck}
        footer={
          canMarkReady ? (
            <MarkReadyForm
              embedded
              studentId={studentId}
              validation={validation}
              onMarked={onChanged}
            />
          ) : canProcess ? (
            <ProcessScheduleForm
              embedded
              studentId={studentId}
              validation={validation}
              onProcessed={onChanged}
            />
          ) : undefined
        }
      />
    </>
  );
}

interface ValidatedScheduleProps extends Omit<
  ReviewPanelProps,
  "validation" | "onRecheck"
> {
  schedule: ScheduleView;
  actions: React.ReactNode;
}

/** The schedule with its credit hours, followed by the validation card. */
function ValidatedSchedule({
  schedule,
  actions,
  ...panel
}: ValidatedScheduleProps) {
  const validation = useApiResource(fetchScheduleValidation, panel.studentId);
  return (
    <>
      <StudentScheduleView
        schedule={schedule}
        actions={actions}
        hours={
          validation.state.status === "ready"
            ? validation.state.data.hours
            : undefined
        }
      />
      <ReviewPanel
        {...panel}
        validation={validation.state}
        onRecheck={validation.reload}
      />
    </>
  );
}

interface ScheduleBodyProps {
  studentId: string;
  isAdvising: boolean;
  /** The student's major and semester, which the assignable tutorials must match. */
  major?: string;
  semester?: number;
}

function ScheduleBody({
  studentId,
  isAdvising,
  major,
  semester,
}: ScheduleBodyProps) {
  const { user } = useAuth();
  const { state, reload } = useApiResource(fetchStudentSchedule, studentId);
  // The bachelor project card loads its own data, so it starts again after anything that changes the schedule.
  const [revision, setRevision] = React.useState(0);
  const refresh = () => {
    reload();
    setRevision((current) => current + 1);
  };
  const canAssign = user?.role === "COORDINATOR";
  const schedule = state.status === "ready" ? state.data : null;
  const isStaffEditor =
    user?.role === "COORDINATOR" || user?.role === "ADVISOR";
  const isDraft =
    schedule?.scheduleType === "ADVISING" &&
    (schedule.workflowStatus === "DRAFT" ||
      schedule.workflowStatus === "REOPENED");
  const canMarkReady = isStaffEditor && isDraft;
  const canReopen =
    isStaffEditor &&
    schedule?.scheduleType === "ADVISING" &&
    schedule.workflowStatus === "PROCESSED";
  // Before processing: a draft, or released but not yet processed.
  const canValidate =
    isStaffEditor &&
    schedule?.scheduleType === "ADVISING" &&
    (isDraft || schedule.workflowStatus === "READY_FOR_STUDENT_REVIEW");
  // A student with no schedule yet can get a new draft; a draft can be edited.
  const canEditDraft =
    isStaffEditor &&
    isAdvising &&
    (isDraft ||
      (state.status === "error" && state.code === "SCHEDULE_NOT_FOUND"));

  const editActions = canEditDraft ? (
    <>
      {/* #83: only advisors submit extra-hours requests, for a draft. */}
      {user?.role === "ADVISOR" && isDraft && (
        <RequestExtraHoursButton studentId={studentId} />
      )}
      <Button nativeButton={false} render={<Link to="edit" />}>
        {isDraft ? "Edit draft" : "Create draft"}
      </Button>
    </>
  ) : null;

  return (
    <div className="flex h-full min-h-0 flex-col gap-6">
      {/* Assigning is an action, so it sits above the schedule. */}
      {canAssign && !isAdvising && state.status !== "loading" && (
        <AssignTemplateForm
          studentId={studentId}
          major={major}
          semester={semester}
          isReassign={schedule !== null}
          onAssigned={reload}
        />
      )}
      {/* No schedule yet, so there's no card to hold the button. */}
      {!schedule && editActions && (
        <div className="flex flex-wrap justify-end gap-2">{editActions}</div>
      )}

      {state.status === "loading" && <IconLoader label="Loading schedule" />}
      {isStaffEditor && isAdvising && schedule && (
        <SlotChangeRequestsPanel
          schedule={schedule}
          studentId={studentId}
          onChanged={refresh}
        />
      )}
      {state.status === "ready" &&
        (canValidate ? (
          // Remounts (re-checks) when the workflow status or the bachelor project changes, e.g. after marking ready.
          <ValidatedSchedule
            key={`${state.data.workflowStatus}-${state.data.bachelorProject?.season ?? ""}`}
            schedule={state.data}
            actions={editActions}
            studentId={studentId}
            canMarkReady={canMarkReady}
            canProcess={
              state.data.workflowStatus === "READY_FOR_STUDENT_REVIEW"
            }
            onChanged={refresh}
          />
        ) : state.data.workflowStatus === "CHANGE_REQUEST_PENDING" ? (
          <details className="rounded-2xl border border-border bg-card p-5 sm:p-6">
            <summary className="cursor-pointer font-heading text-xl font-semibold">
              View the student's full timetable
            </summary>
            <div className="mt-5">
              <StudentScheduleView
                schedule={state.data}
                actions={editActions}
              />
            </div>
          </details>
        ) : (
          <StudentScheduleView schedule={state.data} actions={editActions} />
        ))}
      {state.status === "error" &&
        (state.code === "SCHEDULE_NOT_FOUND" ? (
          <ListEmptyState
            icon={CalendarOff}
            message={state.message}
            className="m-0"
          />
        ) : (
          <Alert>{state.message}</Alert>
        ))}

      {/* Req 60: the bachelor project and its season, for a student being advised. */}
      {isStaffEditor && isAdvising && (
        <BachelorProjectCard
          key={revision}
          studentId={studentId}
          onChanged={refresh}
        />
      )}

      {canReopen && (
        <ReopenScheduleForm studentId={studentId} onReopened={refresh} />
      )}
    </div>
  );
}

/** Advisors only open advising students; for everyone else the student's type decides. */
export function StudentSchedulePage() {
  const { studentId = "" } = useParams();
  const { user } = useAuth();
  const { state } = useApiResource(fetchDirectoryStudent, studentId);

  if (user?.role === "ADVISOR") {
    return <ScheduleBody studentId={studentId} isAdvising />;
  }
  if (state.status === "loading") return <IconLoader label="Loading student" />;
  if (state.status === "error") return <Alert>{state.message}</Alert>;
  const { studentType, major, currentSemester } = state.data.studentProfile;
  return (
    <ScheduleBody
      studentId={studentId}
      isAdvising={studentType === "ADVISING"}
      major={major}
      semester={currentSemester}
    />
  );
}
