import { CalendarOff } from "lucide-react";
import * as React from "react";
import { Link, useParams } from "react-router";

import { ListEmptyState } from "@/components/ListEmptyState";
import { Alert } from "@/components/Alert";
import { IconLoader } from "@/components/IconLoader";
import { useAdvisingStudent } from "@/features/advising-students";
import { BachelorProjectCard } from "@/features/bachelor-project";
import {
  AssignTemplateForm,
  fetchScheduleValidation,
  fetchStudentSchedule,
  MarkReadyForm,
  ProcessScheduleForm,
  ReassignStudentButton,
  ReopenScheduleForm,
  ScheduleValidationSummary,
  StudentScheduleView,
  SlotChangeRequestsPanel,
  type ScheduleView,
} from "@/features/schedule";
import { fetchDirectoryStudent } from "@/features/student-directory/api";
import { useApiResource } from "@/hooks/useApiResource";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";

interface ValidatedScheduleProps {
  studentId: string;
  schedule: ScheduleView;
  actions: React.ReactNode;
  /** A draft (not yet released) can be marked ready. */
  canMarkReady: boolean;
  /** Ready for Student Review: can be processed. */
  canProcess: boolean;
  /** After marking ready or processing: reload the schedule. */
  onChanged: () => void;
}

/**
 * The schedule with its credit hours, ending in its validation: the issues, and
 * the next step (mark ready / process), enabled only once there are none.
 */
function ValidatedSchedule({
  studentId,
  schedule,
  actions,
  canMarkReady,
  canProcess,
  onChanged,
}: ValidatedScheduleProps) {
  const validation = useApiResource(fetchScheduleValidation, studentId);
  const nextStep = canMarkReady ? (
    <MarkReadyForm
      embedded
      studentId={studentId}
      validation={validation.state}
      onMarked={onChanged}
    />
  ) : canProcess ? (
    <ProcessScheduleForm
      embedded
      studentId={studentId}
      validation={validation.state}
      onProcessed={onChanged}
    />
  ) : undefined;

  return (
    <StudentScheduleView
      schedule={schedule}
      actions={actions}
      hours={
        validation.state.status === "ready"
          ? validation.state.data.hours
          : undefined
      }
      footer={
        <ScheduleValidationSummary
          state={validation.state}
          onRecheck={validation.reload}
          action={nextStep}
        />
      }
    />
  );
}

interface ScheduleBodyProps {
  studentId: string;
  isAdvising: boolean;
  canEdit: boolean;
  /** The student's major and semester, which the assignable tutorials must match. */
  major?: string;
  semester?: number;
}

function ScheduleBody({
  studentId,
  isAdvising,
  canEdit,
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
    (user?.role === "COORDINATOR" || user?.role === "ADVISOR") && canEdit;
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

  // The schedule card's header button: edit a draft, or reopen a processed schedule (Req 82).
  // #83: extra-hours requests are made from the student's Extra Hours tab.
  const editActions = canEditDraft ? (
    <Button nativeButton={false} render={<Link to="edit" />}>
      {isDraft ? "Edit draft" : "Create draft"}
    </Button>
  ) : canReopen ? (
    <ReopenScheduleForm studentId={studentId} onReopened={refresh} />
  ) : null;
  // Req 30: a normal student who has a schedule is moved from its card.
  const scheduleActions =
    canAssign && !isAdvising && schedule ? (
      <ReassignStudentButton
        studentId={studentId}
        schedule={schedule}
        major={major}
        semester={semester}
        onReassigned={reload}
      />
    ) : (
      editActions
    );

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-6">
      {user?.role === "ADVISOR" && !canEdit && (
        <Alert variant="info">
          Only this student&apos;s assigned advisor can change their schedule or
          bachelor project. You are viewing this student read-only.
        </Alert>
      )}
      {/* Assigning is an action, so it sits above the schedule. */}
      {canAssign && !isAdvising && !schedule && state.status !== "loading" && (
        <AssignTemplateForm
          studentId={studentId}
          major={major}
          semester={semester}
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
          <StudentScheduleView
            schedule={state.data}
            actions={scheduleActions}
          />
        ))}
      {state.status === "error" &&
        (state.code === "SCHEDULE_NOT_FOUND" ? (
          <ListEmptyState
            size="page"
            icon={CalendarOff}
            message={state.message}
            className="m-0 rounded-2xl border border-border bg-card"
          />
        ) : (
          <Alert>{state.message}</Alert>
        ))}

      {/* Req 60: the bachelor project and its season, for a student being advised. */}
      {(user?.role === "COORDINATOR" || user?.role === "ADVISOR") &&
        isAdvising && (
          <BachelorProjectCard
            key={revision}
            studentId={studentId}
            canEdit={isStaffEditor}
            onChanged={refresh}
          />
        )}
    </div>
  );
}

function AdvisorStudentSchedule({ studentId }: { studentId: string }) {
  const { status, student, errorMessage } = useAdvisingStudent(studentId);
  if (status === "loading") return <IconLoader label="Loading student" />;
  if (status === "error" || !student) {
    return <Alert>{errorMessage ?? "Couldn't load this student."}</Alert>;
  }
  return (
    <ScheduleBody
      studentId={studentId}
      isAdvising
      canEdit={student.isMine}
      major={student.major ?? undefined}
      semester={student.currentSemester ?? undefined}
    />
  );
}

function DirectoryStudentSchedule({
  studentId,
  canEdit,
}: {
  studentId: string;
  canEdit: boolean;
}) {
  const { state } = useApiResource(fetchDirectoryStudent, studentId);
  if (state.status === "loading") return <IconLoader label="Loading student" />;
  if (state.status === "error") return <Alert>{state.message}</Alert>;
  const { studentType, major, currentSemester } = state.data.studentProfile;
  return (
    <ScheduleBody
      studentId={studentId}
      isAdvising={studentType === "ADVISING"}
      canEdit={canEdit}
      major={major}
      semester={currentSemester}
    />
  );
}

/** Advisors only open advising students (and edit only their own); coordinators can edit any student. */
export function StudentSchedulePage() {
  const { studentId = "" } = useParams();
  const { user } = useAuth();

  if (user?.role === "ADVISOR") {
    return <AdvisorStudentSchedule studentId={studentId} />;
  }
  return (
    <DirectoryStudentSchedule
      studentId={studentId}
      canEdit={user?.role === "COORDINATOR"}
    />
  );
}
