import { useParams } from "react-router";

import { Alert } from "@/components/Alert";
import { PageHeader } from "@/components/PageHeader";
import { Spinner } from "@/components/Spinner";
import { MandatoryCoursesView } from "@/features/academic-history";
import {
  DraftContextPanel,
  DraftScheduleForm,
  fetchScheduleOptions,
  fetchStudentSchedule,
} from "@/features/schedule";
import { StudentPreferencesView } from "@/features/scheduling-preferences";
import { useApiResource } from "@/hooks/useApiResource";
import { useAuth } from "@/hooks/useAuth";

const EDITABLE = new Set(["NOT_STARTED", "DRAFT", "REOPENED"]);

/** Where an advisor or coordinator builds an advising student's draft. */
export function DraftSchedulePage() {
  const { studentId = "" } = useParams();
  const { user } = useAuth();
  const options = useApiResource(fetchScheduleOptions);
  const current = useApiResource(fetchStudentSchedule, studentId);
  const doneHref = `/${user?.role === "ADVISOR" ? "advisor" : "coordinator"}/students/${studentId}/schedule`;

  // No schedule yet is fine: the draft starts empty.
  const hasNoSchedule =
    current.state.status === "error" &&
    current.state.code === "SCHEDULE_NOT_FOUND";
  const schedule = current.state.status === "ready" ? current.state.data : null;
  const isLocked = schedule !== null && !EDITABLE.has(schedule.workflowStatus);

  if (
    options.state.status === "ready" &&
    (hasNoSchedule || (schedule && !isLocked))
  ) {
    return (
      <div className="flex flex-col gap-6 xl:h-[calc(100svh-3.5rem)]">
        <DraftScheduleForm
          options={options.state.data}
          studentId={studentId}
          entries={schedule?.entries ?? []}
          doneHref={doneHref}
          context={
            // #58 and #61: what the advisor must see while building the draft.
            <DraftContextPanel
              label="About this student"
              tabs={[
                {
                  id: "preferences",
                  label: "Scheduling preferences",
                  content: <StudentPreferencesView studentId={studentId} />,
                },
                {
                  id: "mandatory",
                  label: "Mandatory courses",
                  content: <MandatoryCoursesView studentId={studentId} />,
                },
              ]}
            />
          }
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Student draft schedule"
        description="Build the courses and slots for an advising student."
      />
      {(options.state.status === "loading" ||
        current.state.status === "loading") && (
        <Spinner label="Loading draft" />
      )}
      {options.state.status === "error" && (
        <Alert>{options.state.message}</Alert>
      )}
      {current.state.status === "error" && !hasNoSchedule && (
        <Alert>{current.state.message}</Alert>
      )}
      {isLocked && (
        <Alert variant="info">
          This schedule has been released and can no longer be edited as a
          draft.
        </Alert>
      )}
    </div>
  );
}
