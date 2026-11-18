import * as React from "react";
import { useParams } from "react-router";

import { Alert } from "@/components/Alert";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { DetailTile } from "@/components/DetailTile";
import { SectionCard } from "@/components/SectionCard";
import { IconLoader } from "@/components/IconLoader";
import { Button } from "@/components/ui/button";
import { AdvisingSummaryCard } from "@/features/advising-summary";
import {
  fetchDirectoryStudent,
  setDirectoryStudentAccountStatus,
  type DirectoryStudent,
} from "@/features/student-directory/api";
import {
  formatDirectoryLabel,
  formatDirectoryMajor,
} from "@/features/student-directory/labels";
import { useAuth } from "@/hooks/useAuth";
import { ApiError } from "@/lib/api";

type State =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; student: DirectoryStudent };

export function StudentDetailsPage() {
  const { studentId = "" } = useParams();
  const { token, user } = useAuth();
  const [state, setState] = React.useState<State>({ status: "loading" });
  const [attempt, setAttempt] = React.useState(0);
  const [isUpdatingAccountStatus, setIsUpdatingAccountStatus] =
    React.useState(false);
  const [isConfirmingAccountStatus, setIsConfirmingAccountStatus] =
    React.useState(false);
  const [accountStatusError, setAccountStatusError] = React.useState("");

  const updateAccountStatus = async () => {
    if (state.status !== "ready" || !token || user?.role !== "ADMINISTRATOR") {
      return;
    }

    setIsUpdatingAccountStatus(true);
    setAccountStatusError("");
    try {
      const updated = await setDirectoryStudentAccountStatus(
        token,
        studentId,
        !state.student.isActive,
      );
      setState({
        status: "ready",
        student: { ...state.student, isActive: updated.isActive },
      });
      setIsConfirmingAccountStatus(false);
    } catch (error: unknown) {
      setAccountStatusError(
        error instanceof Error
          ? error.message
          : "Couldn't update this student's account status. Please try again.",
      );
    } finally {
      setIsUpdatingAccountStatus(false);
    }
  };

  React.useEffect(() => {
    if (!token) return undefined;

    let isCurrent = true;
    fetchDirectoryStudent(token, studentId)
      .then((student) => {
        if (isCurrent) setState({ status: "ready", student });
      })
      .catch((error: unknown) => {
        if (!isCurrent) return;
        setState({
          status: "error",
          message:
            error instanceof ApiError
              ? error.message
              : "Couldn't load this student's details. Please try again.",
        });
      });

    return () => {
      isCurrent = false;
    };
  }, [token, studentId, attempt]);

  return (
    <div className="flex flex-col gap-6">
      {state.status === "loading" && (
        <IconLoader label="Loading student details" />
      )}

      {state.status === "error" && (
        <div className="flex flex-col items-start gap-3">
          <Alert>{state.message}</Alert>
          <Button
            variant="outline"
            onClick={() => {
              setState({ status: "loading" });
              setAttempt((current) => current + 1);
            }}
          >
            Try again
          </Button>
        </div>
      )}

      {state.status === "ready" && (
        <>
          <SectionCard
            title="Academic Profile"
            aside={
              <span className="rounded-full bg-pill px-3 py-1 text-xs font-semibold whitespace-nowrap text-pill-foreground">
                {state.student.isActive ? "Active account" : "Inactive account"}
              </span>
            }
          >
            <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <DetailTile label="Full name">
                {state.student.fullName}
              </DetailTile>
              <DetailTile label="GUC email">{state.student.email}</DetailTile>
              <DetailTile label="Student ID">
                {state.student.studentProfile.studentId}
              </DetailTile>
              <DetailTile label="Student type">
                {formatDirectoryLabel(state.student.studentProfile.studentType)}
              </DetailTile>
              <DetailTile label="Faculty">
                {formatDirectoryLabel(state.student.studentProfile.faculty)}
              </DetailTile>
              <DetailTile label="Major">
                {formatDirectoryMajor(state.student.studentProfile.major)}
              </DetailTile>
              <DetailTile label="Current semester">
                Semester {state.student.studentProfile.currentSemester}
              </DetailTile>
              <DetailTile label="Study group">
                {state.student.studentProfile.studyGroup}
              </DetailTile>
              <DetailTile label="GPA">
                {state.student.studentProfile.gpa?.toFixed(2) ??
                  "Not available"}
              </DetailTile>
              <DetailTile label="Academic standing">
                {formatDirectoryLabel(
                  state.student.studentProfile.academicStanding,
                )}
              </DetailTile>
              <DetailTile label="Advising reason">
                {state.student.studentProfile.advisingReason
                  ? formatDirectoryLabel(
                      state.student.studentProfile.advisingReason,
                    )
                  : "Not applicable"}
              </DetailTile>
              <DetailTile label="Assigned advisor">
                {state.student.studentProfile.assignedAdvisor ? (
                  <>
                    {state.student.studentProfile.assignedAdvisor.fullName}
                    <span className="block text-muted-foreground">
                      {state.student.studentProfile.assignedAdvisor.email}
                    </span>
                  </>
                ) : (
                  "Not assigned"
                )}
              </DetailTile>
            </dl>
          </SectionCard>

          <SectionCard title="Scheduling Workflow">
            <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <DetailTile label="Workflow status">
                {formatDirectoryLabel(
                  state.student.studentProfile.workflowStatus,
                )}
              </DetailTile>
              <DetailTile label="Blocking step">
                {state.student.studentProfile.blockingStep?.text ?? "None"}
              </DetailTile>
              <DetailTile label="Last updated">
                {state.student.studentProfile.lastUpdatedAt
                  ? new Date(
                      state.student.studentProfile.lastUpdatedAt,
                    ).toLocaleString()
                  : "Not updated"}
              </DetailTile>
            </dl>
          </SectionCard>

          {state.student.studentProfile.studentType === "ADVISING" && (
            <AdvisingSummaryCard studentId={studentId} />
          )}

          {user?.role === "ADMINISTRATOR" && (
            <SectionCard title="Account actions">
              <div className="flex justify-start">
                <Button
                  variant={state.student.isActive ? "destructive" : "outline"}
                  disabled={isUpdatingAccountStatus}
                  onClick={() => {
                    setAccountStatusError("");
                    setIsConfirmingAccountStatus(true);
                  }}
                >
                  {state.student.isActive
                    ? "Deactivate account"
                    : "Activate account"}
                </Button>
              </div>
            </SectionCard>
          )}
        </>
      )}

      {state.status === "ready" && user?.role === "ADMINISTRATOR" && (
        <ConfirmDialog
          open={isConfirmingAccountStatus}
          onOpenChange={(open) => {
            if (!open && !isUpdatingAccountStatus) {
              setIsConfirmingAccountStatus(false);
              setAccountStatusError("");
            }
          }}
          title={`${
            state.student.isActive ? "Deactivate" : "Activate"
          } ${state.student.fullName}'s account?`}
          description={
            state.student.isActive
              ? "The student will no longer be able to sign in."
              : "The student will be able to sign in again."
          }
          confirmLabel={
            state.student.isActive ? "Deactivate account" : "Activate account"
          }
          confirmVariant={state.student.isActive ? "destructive" : "default"}
          isBusy={isUpdatingAccountStatus}
          error={accountStatusError || null}
          onConfirm={() => void updateAccountStatus()}
        />
      )}
    </div>
  );
}
