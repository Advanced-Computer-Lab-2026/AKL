import { useEffect, useState, type ReactNode } from "react";
import { AlertCircle, Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";

type Role = "STUDENT" | "ADVISOR" | "COORDINATOR" | "ADMINISTRATOR";

interface AssignedAdvisor {
  fullName: string;
  email: string;
}

interface StudentDetails {
  studentId: string;
  studentType: "NORMAL" | "ADVISING";
  major: "CS" | "DMET";
  currentSemester: number;
  academicStanding: "PROBATION" | "GOOD_ACADEMIC_STANDING";
  assignedAdvisor: AssignedAdvisor | null;
  scheduleStatus: string | null;
}

interface UserProfile {
  fullName: string;
  email: string;
  role: Role;
  student?: StudentDetails;
}

type ApiResponse<T> =
  | { success: true; data: T }
  | { success: false; error: { message: string; code: string } };

type ProfileState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "success"; profile: UserProfile };

const ACCESS_TOKEN_KEY = "accessToken";
const PROFILE_ENDPOINT = "/api/profile/me";

const MAJOR_LABELS: Record<StudentDetails["major"], string> = {
  CS: "Computer Science",
  DMET: "Digital Media Engineering & Technology",
};

const STANDING_LABELS: Record<StudentDetails["academicStanding"], string> = {
  GOOD_ACADEMIC_STANDING: "Good academic standing",
  PROBATION: "Probation",
};

function formatEnum(value: string) {
  const text = value.toLowerCase().replaceAll("_", " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

async function fetchMyProfile(signal: AbortSignal): Promise<UserProfile> {
  const token = localStorage.getItem(ACCESS_TOKEN_KEY);
  const response = await fetch(PROFILE_ENDPOINT, {
    signal,
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  const body = (await response.json()) as ApiResponse<UserProfile>;

  if (!body.success) {
    throw new Error(body.error.message);
  }

  return body.data;
}

function useMyProfile() {
  const [state, setState] = useState<ProfileState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    fetchMyProfile(controller.signal)
      .then((profile) => setState({ status: "success", profile }))
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setState({
          status: "error",
          message:
            error instanceof Error
              ? error.message
              : "Could not load your profile.",
        });
      });

    return () => controller.abort();
  }, [attempt]);

  const retry = () => {
    setState({ status: "loading" });
    setAttempt((current) => current + 1);
  };

  return { state, retry };
}

interface ProfileFieldProps {
  label: string;
  children: ReactNode;
}

function ProfileField({ label, children }: ProfileFieldProps) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-xs font-medium text-muted-foreground uppercase">
        {label}
      </dt>
      <dd className="text-sm">{children}</dd>
    </div>
  );
}

interface ProfileSectionProps {
  title: string;
  children: ReactNode;
}

function ProfileSection({ title, children }: ProfileSectionProps) {
  return (
    <section className="rounded-xl border bg-card p-6 text-card-foreground">
      <h2 className="mb-4 font-heading text-base font-medium">{title}</h2>
      <dl className="grid gap-4 sm:grid-cols-2">{children}</dl>
    </section>
  );
}

interface AdvisorFieldProps {
  advisor: AssignedAdvisor | null;
}

function AdvisorField({ advisor }: AdvisorFieldProps) {
  return (
    <ProfileField label="Assigned advisor">
      {advisor ? (
        <>
          {advisor.fullName}
          <br />
          <a
            href={`mailto:${advisor.email}`}
            className="text-muted-foreground underline-offset-4 hover:underline"
          >
            {advisor.email}
          </a>
        </>
      ) : (
        <span className="text-muted-foreground">Not assigned yet</span>
      )}
    </ProfileField>
  );
}

interface StudentDetailsSectionProps {
  student: StudentDetails;
}

function StudentDetailsSection({ student }: StudentDetailsSectionProps) {
  const showAdvisor =
    student.studentType === "ADVISING" || student.assignedAdvisor !== null;

  return (
    <ProfileSection title="Academic information">
      <ProfileField label="Student ID">{student.studentId}</ProfileField>
      <ProfileField label="Student type">
        {formatEnum(student.studentType)}
      </ProfileField>
      <ProfileField label="Major">{MAJOR_LABELS[student.major]}</ProfileField>
      <ProfileField label="Current semester">
        Semester {student.currentSemester}
      </ProfileField>
      <ProfileField label="Academic standing">
        {STANDING_LABELS[student.academicStanding]}
      </ProfileField>
      <ProfileField label="Schedule status">
        {student.scheduleStatus ? (
          formatEnum(student.scheduleStatus)
        ) : (
          <span className="text-muted-foreground">No schedule this term</span>
        )}
      </ProfileField>
      {showAdvisor && <AdvisorField advisor={student.assignedAdvisor} />}
    </ProfileSection>
  );
}

interface ProfileErrorProps {
  message: string;
  onRetry: () => void;
}

function ProfileError({ message, onRetry }: ProfileErrorProps) {
  return (
    <div
      role="alert"
      className="flex flex-col items-start gap-3 rounded-xl border border-destructive/40 bg-destructive/10 p-6 text-sm"
    >
      <p className="flex items-center gap-2 font-medium text-destructive">
        <AlertCircle aria-hidden="true" className="size-4" />
        {message}
      </p>
      <Button variant="outline" onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}

export function Profile() {
  const { state, retry } = useMyProfile();

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-6">
      <h1 className="font-heading text-2xl font-medium">My profile</h1>

      {state.status === "loading" && (
        <p
          role="status"
          className="flex items-center gap-2 text-sm text-muted-foreground"
        >
          <Loader2 aria-hidden="true" className="size-4 animate-spin" />
          Loading your profile…
        </p>
      )}

      {state.status === "error" && (
        <ProfileError message={state.message} onRetry={retry} />
      )}

      {state.status === "success" && (
        <>
          <ProfileSection title="Account">
            <ProfileField label="Full name">
              {state.profile.fullName}
            </ProfileField>
            <ProfileField label="GUC email">{state.profile.email}</ProfileField>
            <ProfileField label="Role">
              {formatEnum(state.profile.role)}
            </ProfileField>
          </ProfileSection>
          {state.profile.student && (
            <StudentDetailsSection student={state.profile.student} />
          )}
        </>
      )}
    </main>
  );
}
