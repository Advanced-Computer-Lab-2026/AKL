import { Link, useNavigate, useParams } from "react-router";
import { toast } from "sonner";

import { Alert } from "@/components/Alert";
import { IconLoader } from "@/components/IconLoader";
import { ListEmptyState } from "@/components/ListEmptyState";
import { ListPanel } from "@/components/ListPanel";
import { PageHeader } from "@/components/PageHeader";
import { ResourceContent } from "@/components/ResourceContent";
import { Button } from "@/components/ui/button";
import {
  fetchMandatoryCourses,
  mandatoryCoursesPath,
} from "@/features/academic-history";
import { useAdvisingStudent } from "@/features/advising-students";
import {
  ExtraHoursRequestForm,
  fetchExtraHoursOptions,
  formatEgp,
  type HoursRequest,
} from "@/features/extra-hours";
import { fetchCourseEligibility, fetchCreditHours } from "@/features/schedule";
import { useApiResource } from "@/hooks/useApiResource";
import { studentPagePath, studentRecordPath } from "@/lib/routes";

const DRAFT_STATUSES = new Set(["DRAFT", "REOPENED"]);

/**
 * #83: an advisor asks the coordinator for credit hours above an advising
 * student's allowance, for chosen courses of the student's draft schedule.
 */
export function RequestExtraHoursPage() {
  const { studentId = "" } = useParams();
  const navigate = useNavigate();
  const advising = useAdvisingStudent(studentId);
  const options = useApiResource(fetchExtraHoursOptions, studentId);
  const eligibility = useApiResource(fetchCourseEligibility, studentId);
  const mandatory = useApiResource(
    fetchMandatoryCourses,
    mandatoryCoursesPath(studentId),
  );
  const creditHours = useApiResource(fetchCreditHours, studentId);
  const schedulePath = studentPagePath("ADVISOR", studentId, "schedule");
  // Back to (and, once sent, on to) the student's Extra hours tab.
  const extraHoursPath = studentRecordPath("ADVISOR", "extra-hours", studentId);
  const student =
    options.state.status === "ready" ? options.state.data.student : null;
  // These only refine the list and prices; if one fails, the server still checks.
  const isRefining = [eligibility, mandatory, creditHours].some(
    (resource) => resource.state.status === "loading",
  );

  const handleSubmitted = (request: HoursRequest) => {
    toast.success(
      `Request sent to the coordinator: ${request.requestedHours} h, ${formatEgp(request.amountCents)}.`,
    );
    void navigate(extraHoursPath);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-6">
      <PageHeader
        title="Request extra hours"
        description={
          student
            ? `${student.fullName}${student.studentId ? ` · ${student.studentId}` : ""}`
            : "Ask the coordinator for hours above the student's allowance."
        }
        backHref={extraHoursPath}
        backLabel="Back to extra hours"
      />
      <ResourceContent
        state={options.state}
        onRetry={options.reload}
        loadingLabel="Loading courses"
      >
        {(data) => {
          if (advising.status === "loading") {
            return <IconLoader label="Checking advisor assignment" />;
          }
          if (advising.status === "error") {
            return (
              <Alert>
                {advising.errorMessage ?? "Couldn't verify advisor assignment."}
              </Alert>
            );
          }
          if (!advising.student?.isMine) {
            return (
              <ListPanel
                title="Request extra hours"
                isTitleVisible={false}
                className="flex-1"
              >
                <ListEmptyState
                  size="page"
                  message="Only this student's assigned advisor can request extra hours."
                />
              </ListPanel>
            );
          }
          if (isRefining) return <IconLoader label="Loading courses" />;
          if (
            !data.schedule ||
            !DRAFT_STATUSES.has(data.schedule.workflowStatus)
          ) {
            return (
              <ListPanel
                title="Request extra hours"
                isTitleVisible={false}
                className="flex-1"
              >
                <ListEmptyState
                  size="page"
                  message="Extra hours are requested for a draft schedule. Create or reopen this student's draft first."
                >
                  <Button
                    variant="outline"
                    nativeButton={false}
                    render={<Link to={schedulePath} />}
                  >
                    Go to schedule
                  </Button>
                </ListEmptyState>
              </ListPanel>
            );
          }
          if (data.allowance.probation) {
            return (
              <ListPanel
                title="Request extra hours"
                isTitleVisible={false}
                className="flex-1"
              >
                <ListEmptyState
                  size="page"
                  message={`${data.student.fullName} is on probation (or has a GPA of 3.7 or higher), so they can't receive extra hours.`}
                />
              </ListPanel>
            );
          }
          const pending =
            creditHours.state.status === "ready"
              ? creditHours.state.data.pendingExtra
              : 0;
          if (pending > 0) {
            return (
              <ListPanel
                title="Request extra hours"
                isTitleVisible={false}
                className="flex-1"
              >
                <ListEmptyState
                  size="page"
                  message={`This student already has an open request for ${pending} extra ${pending === 1 ? "hour" : "hours"}. Only one can be open at a time.`}
                />
              </ListPanel>
            );
          }
          return (
            <ExtraHoursRequestForm
              studentId={studentId}
              options={data}
              eligibleOfferings={
                eligibility.state.status === "ready"
                  ? new Set(
                      eligibility.state.data.offerings
                        .filter((offering) => offering.eligible)
                        .map((offering) => offering.offering),
                    )
                  : null
              }
              repeatedCodes={
                new Set(
                  mandatory.state.status === "ready"
                    ? mandatory.state.data.mandatoryCourses.map(
                        (course) => course.courseCode,
                      )
                    : [],
                )
              }
              onSubmitted={handleSubmitted}
            />
          );
        }}
      </ResourceContent>
    </div>
  );
}
