import { ArrowLeft } from "lucide-react";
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
import { ROLE_HOME } from "@/lib/auth-types";
import { useAuth } from "@/hooks/useAuth";

export function StudentSchedulePage() {
  const { studentId = "" } = useParams();
  const { user } = useAuth();
  const { state, reload } = useApiResource(fetchStudentSchedule, studentId);
  // Admins list their students under users.
  const backHref = user
    ? `${ROLE_HOME[user.role]}/${user.role === "ADMINISTRATOR" ? "users" : "students"}`
    : "/";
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
      <Button
        variant="outline"
        size="lg"
        className="self-start"
        render={<Link to={backHref} />}
      >
        <ArrowLeft />
        Back to students
      </Button>

      <header className="flex flex-wrap items-start justify-between gap-4">
        <h1 className="font-heading text-3xl font-semibold">
          Student Schedule
        </h1>
        {canEditDraft && (
          <Button render={<Link to="edit" />}>
            {isDraft ? "Edit draft" : "Create draft"}
          </Button>
        )}
      </header>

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
