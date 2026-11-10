import { useParams } from "react-router";

import { Alert } from "@/components/Alert";
import { PageHeader } from "@/components/PageHeader";
import { IconLoader } from "@/components/IconLoader";
import {
  fetchEligibleCourses,
  fetchMandatoryCourses,
  mandatoryCoursesPath,
} from "@/features/academic-history";
import {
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
  const mandatory = useApiResource(
    fetchMandatoryCourses,
    mandatoryCoursesPath(studentId),
  );
  const eligible = useApiResource(fetchEligibleCourses, studentId);
  const doneHref = `/${user?.role === "ADVISOR" ? "advisor" : "coordinator"}/students/${studentId}/schedule`;

  // No schedule yet is fine: the draft starts empty.
  const hasNoSchedule =
    current.state.status === "error" &&
    current.state.code === "SCHEDULE_NOT_FOUND";
  const schedule = current.state.status === "ready" ? current.state.data : null;
  const isLocked = schedule !== null && !EDITABLE.has(schedule.workflowStatus);

  // Besides the mandatory courses, the picker offers only what the student is eligible for.
  const mandatoryCodes =
    mandatory.state.status === "ready"
      ? mandatory.state.data.mandatoryCourses.map((c) => c.courseCode)
      : [];
  const eligibleOfferings = new Set(
    eligible.state.status === "ready"
      ? eligible.state.data.courses.map((c) => c.offeringId)
      : [],
  );

  if (
    options.state.status === "ready" &&
    mandatory.state.status !== "loading" &&
    eligible.state.status === "ready" &&
    (hasNoSchedule || (schedule && !isLocked))
  ) {
    return (
      <div className="flex flex-col gap-6">
        <DraftScheduleForm
          options={options.state.data.filter(
            (o) =>
              eligibleOfferings.has(o.offering) ||
              mandatoryCodes.includes(o.courseCode),
          )}
          studentId={studentId}
          entries={schedule?.entries ?? []}
          approvedExtraHours={schedule?.approvedExtraHours ?? 0}
          doneHref={doneHref}
          // #61: mandatory courses start ticked and stay ticked.
          mandatoryCodes={mandatoryCodes}
          context={<StudentPreferencesView studentId={studentId} />}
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
      {eligible.state.status === "error" && (
        <Alert>{eligible.state.message}</Alert>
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
