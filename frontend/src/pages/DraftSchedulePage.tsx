import { useParams } from "react-router";

import { Alert } from "@/components/Alert";
import { ListEmptyState } from "@/components/ListEmptyState";
import { ListPanel } from "@/components/ListPanel";
import { PageHeader } from "@/components/PageHeader";
import { IconLoader } from "@/components/IconLoader";
import {
  fetchMandatoryCourses,
  mandatoryCoursesPath,
} from "@/features/academic-history";
import {
  useAdvisingStudent,
  type AdvisingStudentDetails,
} from "@/features/advising-students";
import {
  DraftScheduleForm,
  fetchCourseEligibility,
  fetchCreditHours,
  fetchScheduleOptions,
  fetchStudentSchedule,
  useLeaveEditor,
} from "@/features/schedule";
import { StudentPreferencesView } from "@/features/scheduling-preferences";
import { useApiResource } from "@/hooks/useApiResource";
import { fetchDirectoryStudent } from "@/features/student-directory/api";
import { useAuth } from "@/hooks/useAuth";

const EDITABLE = new Set(["NOT_STARTED", "DRAFT", "REOPENED"]);

const NO_DIRECTORY_STUDENT = async () => null;

function DraftScheduleEditor({
  studentId,
  advisingStudent,
}: {
  studentId: string;
  advisingStudent?: AdvisingStudentDetails;
}) {
  const { user } = useAuth();
  const options = useApiResource(fetchScheduleOptions);
  const current = useApiResource(fetchStudentSchedule, studentId);
  const mandatory = useApiResource(
    fetchMandatoryCourses,
    mandatoryCoursesPath(studentId),
  );
  const creditHours = useApiResource(fetchCreditHours, studentId);
  const eligibility = useApiResource(fetchCourseEligibility, studentId);
  const student = useApiResource(
    advisingStudent ? NO_DIRECTORY_STUDENT : fetchDirectoryStudent,
    studentId,
  );
  const studentName = advisingStudent
    ? advisingStudent.fullName
    : student.state.status === "ready" && student.state.data
      ? student.state.data.fullName
      : undefined;
  const studentInfo = advisingStudent
    ? `${advisingStudent.major ?? ""} · Semester ${advisingStudent.currentSemester ?? ""}`
    : student.state.status === "ready" && student.state.data
      ? `${student.state.data.studentProfile.major} · Semester ${student.state.data.studentProfile.currentSemester}`
      : undefined;
  const doneHref = `/${user?.role === "ADVISOR" ? "advisor" : "coordinator"}/students/${studentId}/schedule`;
  // For the loading / locked header below; the form has its own.
  const leave = useLeaveEditor(doneHref);

  // No schedule yet is fine: the draft starts empty.
  const hasNoSchedule =
    current.state.status === "error" &&
    current.state.code === "SCHEDULE_NOT_FOUND";
  const schedule = current.state.status === "ready" ? current.state.data : null;
  const isLocked = schedule !== null && !EDITABLE.has(schedule.workflowStatus);

  if (
    options.state.status === "ready" &&
    mandatory.state.status !== "loading" &&
    // Wait so the list doesn't open unfiltered and then shrink; on error, every course is listed.
    eligibility.state.status !== "loading" &&
    (hasNoSchedule || (schedule && !isLocked))
  ) {
    return (
      <div className="flex flex-col gap-6">
        <DraftScheduleForm
          options={options.state.data}
          studentId={studentId}
          studentName={studentName}
          studentInfo={studentInfo}
          entries={schedule?.entries ?? []}
          heldSlotIds={schedule?.reservedSlots ?? []}
          scheduledCourses={schedule?.courses ?? []}
          doneHref={doneHref}
          coursesFixedReason={
            schedule?.graduationPlanLock
              ? `This student's graduation plan is ${
                  schedule.graduationPlanLock.status === "ACCEPTED"
                    ? "accepted"
                    : "awaiting the coordinator's decision"
                }, so this term's courses can't change. You can still change their slots.`
              : null
          }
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
          eligibility={
            eligibility.state.status === "ready"
              ? eligibility.state.data
              : null
          }
          context={<StudentPreferencesView studentId={studentId} />}
        />
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-6">
      <PageHeader
        title="Student draft schedule"
        description="Build the courses and slots for an advising student."
        onBack={leave}
        backLabel="Back to schedule"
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
        <ListPanel
          title="Student draft schedule"
          isTitleVisible={false}
          className="flex-1"
        >
          <ListEmptyState
            size="page"
            message="This schedule has been released and can no longer be edited as a draft."
          />
        </ListPanel>
      )}
    </div>
  );
}

function AdvisorDraftScheduleGuard({ studentId }: { studentId: string }) {
  const { status, student, errorMessage } = useAdvisingStudent(studentId);
  const doneHref = `/advisor/students/${studentId}/schedule`;
  const leave = useLeaveEditor(doneHref);

  if (status === "loading") {
    return <IconLoader label="Loading student" />;
  }
  if (status === "error" || !student) {
    return <Alert>{errorMessage ?? "Couldn't load this student."}</Alert>;
  }
  if (!student.isMine) {
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-6">
        <PageHeader
          title="Student draft schedule"
          description="Only the student's assigned advisor can edit their draft schedule."
          onBack={leave}
          backLabel="Back to schedule"
        />
        <ListPanel
          title="Student draft schedule"
          isTitleVisible={false}
          className="flex-1"
        >
          <ListEmptyState
            size="page"
            message="Only the student's assigned advisor can edit their draft schedule."
          />
        </ListPanel>
      </div>
    );
  }
  return <DraftScheduleEditor studentId={studentId} advisingStudent={student} />;
}

/** Where an advisor or coordinator builds an advising student's draft. */
export function DraftSchedulePage() {
  const { studentId = "" } = useParams();
  const { user } = useAuth();
  if (user?.role === "ADVISOR") {
    return <AdvisorDraftScheduleGuard studentId={studentId} />;
  }
  return <DraftScheduleEditor studentId={studentId} />;
}
