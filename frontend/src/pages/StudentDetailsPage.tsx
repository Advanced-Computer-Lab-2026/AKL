import * as React from "react";
import { useParams } from "react-router";

import { Alert } from "@/components/Alert";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { AssignedAdvisorCard } from "@/components/AssignedAdvisorCard";
import { SectionCard } from "@/components/SectionCard";
import { IconLoader } from "@/components/IconLoader";
import { Button } from "@/components/ui/button";
import { AdvisingSummarySidebar } from "@/features/advising-summary";
import {
  AcademicProfileSection,
  fetchDirectoryStudent,
  SchedulingWorkflowSection,
  sendStudentProbationWarningEmail,
  setDirectoryStudentAccountStatus,
  type DirectoryStudent,
} from "@/features/student-directory";
import { useAuth } from "@/hooks/useAuth";
import { useWorkspaceStudent } from "@/hooks/useWorkspaceStudent";
import { ApiError } from "@/lib/api";

type State =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; student: DirectoryStudent };

export function StudentDetailsPage() {
  const { studentId = "" } = useParams();
  const { token, user } = useAuth();
  const workspace = useWorkspaceStudent();
  const [state, setState] = React.useState<State>({ status: "loading" });
  const [attempt, setAttempt] = React.useState(0);
  const [isUpdatingAccountStatus, setIsUpdatingAccountStatus] =
    React.useState(false);
  const [isConfirmingAccountStatus, setIsConfirmingAccountStatus] =
    React.useState(false);
  const [accountStatusError, setAccountStatusError] = React.useState("");
  const [isSendingProbationEmail, setIsSendingProbationEmail] =
    React.useState(false);
  const [probationEmailFeedback, setProbationEmailFeedback] = React.useState<{
    variant: "success" | "error";
    message: string;
  } | null>(null);

  const sendProbationWarning = async () => {
    if (state.status !== "ready" || !token || user?.role !== "ADMINISTRATOR") {
      return;
    }

    setIsSendingProbationEmail(true);
    setProbationEmailFeedback(null);
    try {
      const result = await sendStudentProbationWarningEmail(
        token,
        state.student.studentProfile.studentId,
      );
      if (result.warningsSentCount > 0) {
        const updatedCount =
          result.warnedStudents[0]?.consecutiveProbationSemesters;
        if (updatedCount !== undefined) {
          setState({
            status: "ready",
            student: {
              ...state.student,
              studentProfile: {
                ...state.student.studentProfile,
                consecutiveProbationSemesters: updatedCount,
              },
            },
          });
        }
        setProbationEmailFeedback({
          variant: "success",
          message: `Probation warning email sent to ${state.student.email}.`,
        });
      } else {
        setProbationEmailFeedback({
          variant: "error",
          message: "No probation warning email was sent for this student.",
        });
      }
    } catch (error: unknown) {
      setProbationEmailFeedback({
        variant: "error",
        message:
          error instanceof Error
            ? error.message
            : "Couldn't send the probation warning email. Please try again.",
      });
    } finally {
      setIsSendingProbationEmail(false);
    }
  };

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
      workspace?.onAccountStatusChange?.(updated.isActive);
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

  const isAdministrator = user?.role === "ADMINISTRATOR";
  const isAdvising =
    state.status === "ready" &&
    state.student.studentProfile.studentType === "ADVISING";
  const canSendProbationWarning =
    isAdministrator &&
    state.status === "ready" &&
    state.student.isActive &&
    state.student.studentProfile.studentType === "ADVISING" &&
    state.student.studentProfile.academicStanding === "PROBATION" &&
    (state.student.studentProfile.consecutiveProbationSemesters ?? 0) >= 2;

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
        <div className="flex flex-wrap items-start gap-6">
          <div className="flex min-w-0 flex-[999_1_36rem] flex-col gap-6">
            <AcademicProfileSection student={state.student} />
            <SchedulingWorkflowSection profile={state.student.studentProfile} />
          </div>

          {(isAdvising || isAdministrator) && (
            <div className="flex min-w-0 flex-[1_1_20rem] flex-col gap-6">
              {isAdvising && (
                <>
                  <AssignedAdvisorCard
                    advisor={state.student.studentProfile.assignedAdvisor}
                  />
                  <AdvisingSummarySidebar studentId={studentId} />
                </>
              )}

              {isAdministrator && (
                <SectionCard title="Account actions">
                  <div className="flex flex-col items-start gap-3">
                    <div className="flex flex-wrap gap-2">
                      <Button
                        variant={
                          state.student.isActive ? "destructive" : "outline"
                        }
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

                      {canSendProbationWarning && (
                        <Button
                          variant="outline"
                          disabled={isSendingProbationEmail}
                          onClick={() => void sendProbationWarning()}
                        >
                          {isSendingProbationEmail
                            ? "Sending probation email…"
                            : "Send probation warning email"}
                        </Button>
                      )}
                    </div>

                    {probationEmailFeedback && (
                      <Alert variant={probationEmailFeedback.variant}>
                        {probationEmailFeedback.message}
                      </Alert>
                    )}
                  </div>
                </SectionCard>
              )}
            </div>
          )}
        </div>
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
