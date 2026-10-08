import { useParams } from "react-router";

import { Alert } from "@/components/Alert";
import { Spinner } from "@/components/Spinner";
import {
  AssignTemplateForm,
  fetchStudentSchedule,
  StudentScheduleView,
} from "@/features/schedule";
import { useApiResource } from "@/hooks/useApiResource";
import { useAuth } from "@/hooks/useAuth";

export function StudentSchedulePage() {
  const { studentId = "" } = useParams();
  const { user } = useAuth();
  const { state, reload } = useApiResource(fetchStudentSchedule, studentId);
  const canAssign = user?.role === "COORDINATOR";

  return (
    <div className="flex max-w-[min(100%,1400px)] flex-col gap-6">
      <header>
        <h1 className="font-heading text-3xl font-semibold">
          Student schedule
        </h1>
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

      {canAssign && state.status !== "loading" && (
        <AssignTemplateForm studentId={studentId} onAssigned={reload} />
      )}
    </div>
  );
}
