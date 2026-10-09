import * as React from "react";
import { Link, useParams } from "react-router";

import { Alert } from "@/components/Alert";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { SectionCard } from "@/components/SectionCard";
import { Spinner } from "@/components/Spinner";
import { Button, buttonVariants } from "@/components/ui/button";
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
import { cn } from "@/lib/utils";

type State =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; student: DirectoryStudent };

function DetailField({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="border-b border-border py-3 last:border-b-0">
      <dt className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        {label}
      </dt>
      <dd className="mt-1 break-words text-sm">{children}</dd>
    </div>
  );
}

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
  const directoryHref =
    user?.role === "COORDINATOR" ? "/coordinator/students" : "/admin/users";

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
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-3xl font-semibold">
            Student details
          </h1>
          {state.status === "ready" && (
            <p className="mt-1 text-muted-foreground">
              {state.student.fullName}
            </p>
          )}
        </div>
        <Link
          to={directoryHref}
          className={cn(buttonVariants({ variant: "outline" }))}
        >
          Back to students
        </Link>
      </header>

      {state.status === "loading" && (
        <p role="status" className="flex items-center gap-2">
          <Spinner label="Loading student details" />
          Loading student details…
        </p>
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
            title="Academic profile"
            aside={
              <span
                className={`inline-flex rounded-full px-3 py-1 text-sm font-semibold ${
                  state.student.isActive
                    ? "bg-green-100 text-green-800"
                    : "bg-red-100 text-red-800"
                }`}
              >
                {state.student.isActive
                  ? "Active account"
                  : "Inactive account"}
              </span>
            }
          >
            <dl className="grid gap-x-8 sm:grid-cols-2">
              <DetailField label="Full name">{state.student.fullName}</DetailField>
              <DetailField label="GUC email">{state.student.email}</DetailField>
              <DetailField label="Student ID">
                {state.student.studentProfile.studentId}
              </DetailField>
              <DetailField label="Student type">
                {formatDirectoryLabel(state.student.studentProfile.studentType)}
              </DetailField>
              <DetailField label="Faculty">
                {formatDirectoryLabel(state.student.studentProfile.faculty)}
              </DetailField>
              <DetailField label="Major">
                {formatDirectoryMajor(state.student.studentProfile.major)}
              </DetailField>
              <DetailField label="Current semester">
                Semester {state.student.studentProfile.currentSemester}
              </DetailField>
              <DetailField label="Study group">
                {state.student.studentProfile.studyGroup}
              </DetailField>
              <DetailField label="GPA">
                {state.student.studentProfile.gpa?.toFixed(2) ?? "Not available"}
              </DetailField>
              <DetailField label="Academic standing">
                {formatDirectoryLabel(
                  state.student.studentProfile.academicStanding,
                )}
              </DetailField>
              <DetailField label="Advising reason">
                {state.student.studentProfile.advisingReason
                  ? formatDirectoryLabel(
                      state.student.studentProfile.advisingReason,
                    )
                  : "Not applicable"}
              </DetailField>
              <DetailField label="Assigned advisor">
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
              </DetailField>
            </dl>
          </SectionCard>

          <SectionCard title="Scheduling workflow">
            <dl className="grid gap-x-8 sm:grid-cols-2">
              <DetailField label="Workflow status">
                {formatDirectoryLabel(
                  state.student.studentProfile.workflowStatus,
                )}
              </DetailField>
              <DetailField label="Blocking step">
                {state.student.studentProfile.blockingStep?.text ?? "None"}
              </DetailField>
              <DetailField label="Last updated">
                {state.student.studentProfile.lastUpdatedAt
                  ? new Date(
                      state.student.studentProfile.lastUpdatedAt,
                    ).toLocaleString()
                  : "Not updated"}
              </DetailField>
            </dl>
          </SectionCard>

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
              ? "Are you sure you want to deactivate this account? The student will no longer be able to sign in."
              : "Are you sure you want to activate this account? The student will be able to sign in."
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
