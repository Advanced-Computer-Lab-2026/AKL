import { useParams } from "react-router";

import { Alert } from "@/components/Alert";
import { PageHeader } from "@/components/PageHeader";
import { IconLoader } from "@/components/IconLoader";
import {
  fetchMandatoryCourses,
  mandatoryCoursesPath,
} from "@/features/academic-history";
import {
  DraftScheduleForm,
  fetchCreditHours,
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
  const mandatory = useApiResource(
    fetchMandatoryCourses,
    mandatoryCoursesPath(studentId),
  );
  const creditHours = useApiResource(fetchCreditHours, studentId);
  const doneHref = `/${user?.role === "ADVISOR" ? "advisor" : "coordinator"}/students/${studentId}/schedule`;

  // No schedule yet is fine: the draft starts empty.
  const hasNoSchedule =
    current.state.status === "error" &&
    current.state.code === "SCHEDULE_NOT_FOUND";
  const schedule = current.state.status === "ready" ? current.state.data : null;
  const isLocked = schedule !== null && !EDITABLE.has(schedule.workflowStatus);

  if (
    options.state.status === "ready" &&
    mandatory.state.status !== "loading" &&
    (hasNoSchedule || (schedule && !isLocked))
  ) {
    return (
      <div className="flex flex-col gap-6">
        <DraftScheduleForm
          options={options.state.data}
          studentId={studentId}
          entries={schedule?.entries ?? []}
          doneHref={doneHref}
          // #61: mandatory courses start ticked and stay ticked.
          mandatoryCodes={
            mandatory.state.status === "ready"
              ? mandatory.state.data.mandatoryCourses.map((c) => c.courseCode)
              : []
          }
          creditHours={
            creditHours.state.status === "ready"
              ? creditHours.state.data
              : null
          }
          context={
            <div className="shrink-0 rounded-xl border border-border bg-card p-4">
              <StudentPreferencesView studentId={studentId} />
            </div>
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
        <IconLoader label="Loading draft" />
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
