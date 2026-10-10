import { Link, useParams } from "react-router";

import { Alert } from "@/components/Alert";
import { Spinner } from "@/components/Spinner";
import {
  AssignTemplateForm,
  fetchStudentSchedule,
  MarkReadyForm,
  StudentScheduleView,
} from "@/features/schedule";
import { useApiResource } from "@/hooks/useApiResource";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";

export function StudentSchedulePage() {
  const { studentId = "" } = useParams();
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

      {state.status === "loading" && <Spinner label="Loading schedule" />}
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

      {canAssign &&
        state.status !== "loading" &&
        schedule?.scheduleType !== "ADVISING" && (
          <AssignTemplateForm studentId={studentId} onAssigned={reload} />
        )}
    </div>
  );
}
