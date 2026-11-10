import { Link, useParams } from "react-router";

import { Alert } from "@/components/Alert";
import { IconLoader } from "@/components/IconLoader";
import {
  AssignTemplateForm,
  fetchStudentSchedule,
  MarkReadyForm,
  StudentScheduleView,
} from "@/features/schedule";
import { fetchDirectoryStudent } from "@/features/student-directory/api";
import { useApiResource } from "@/hooks/useApiResource";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";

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
  const canAssign = user?.role === "COORDINATOR";
  const schedule = state.status === "ready" ? state.data : null;
  const isStaffEditor =
    user?.role === "COORDINATOR" || user?.role === "ADVISOR";
  const isDraft =
    schedule?.scheduleType === "ADVISING" &&
    (schedule.workflowStatus === "DRAFT" ||
      schedule.workflowStatus === "REOPENED");
  const canMarkReady = isStaffEditor && isDraft;
  // A student with no schedule yet can get a new draft; a draft can be edited.
  const canEditDraft =
    isStaffEditor &&
    isAdvising &&
    (isDraft ||
      (state.status === "error" && state.code === "SCHEDULE_NOT_FOUND"));

  return (
    <div className="flex h-full min-h-0 flex-col gap-6">
      {canEditDraft && (
        <div className="flex justify-end">
          <Button render={<Link to="edit" />}>
            {isDraft ? "Edit draft" : "Create draft"}
          </Button>
        </div>
      )}

      {state.status === "loading" && <IconLoader label="Loading schedule" />}
      {state.status === "ready" && (
        <StudentScheduleView schedule={state.data} />
      )}
      {state.status === "error" &&
        (state.code === "SCHEDULE_NOT_FOUND" ? (
          <Alert variant="info">{state.message}</Alert>
        ) : (
          <Alert>{state.message}</Alert>
        ))}

      {canMarkReady && (
        <MarkReadyForm studentId={studentId} onMarked={reload} />
      )}

      {canAssign && !isAdvising && state.status !== "loading" && (
        <AssignTemplateForm
          studentId={studentId}
          major={major}
          semester={semester}
          onAssigned={reload}
        />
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
