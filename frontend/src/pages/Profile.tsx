import { useEffect, useState, type ReactNode } from "react";
import { Bell, BellOff, Check, Pin, PinOff } from "lucide-react";

import { Alert } from "@/components/Alert";
import { IconLoader } from "@/components/IconLoader";
import { LogoutButton } from "@/components/LogoutButton";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { usePalette } from "@/hooks/usePalette";
import { apiRequest } from "@/lib/api";
import { PALETTES, type PaletteId } from "@/lib/palettes";
import {
  useNotificationPopups,
  useSidebarMode,
  type SidebarMode,
} from "@/lib/preferences";
import { cn } from "@/lib/utils";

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

type ProfileState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "success"; profile: UserProfile };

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

/** Same token and error handling as the rest of the app (lib/api.ts). */
function fetchMyProfile(token: string) {
  return apiRequest<UserProfile>("/profile/me", { token });
}

function useMyProfile() {
  const { token } = useAuth();
  const [state, setState] = useState<ProfileState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!token) return undefined;

    let isCancelled = false;
    fetchMyProfile(token)
      .then((profile) => {
        if (!isCancelled) setState({ status: "success", profile });
      })
      .catch((error: unknown) => {
        if (isCancelled) return;
        setState({
          status: "error",
          message:
            error instanceof Error
              ? error.message
              : "Could not load your profile.",
        });
      });

    return () => {
      isCancelled = true;
    };
  }, [token, attempt]);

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

/** Stylized circular "A" icon representing Automatic (hover-responsive) sidebar mode. */
function AutoModeIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9.5" />
      <path d="M8 16L12 7.5L16 16" />
      <path d="M9.5 13H14.5" />
    </svg>
  );
}

function getSidebarModeMeta(mode: SidebarMode) {
  switch (mode) {
    case "auto":
      return {
        label: "Automatic",
        description: "Minimizes automatically and expands as an overlay on hover.",
        icon: AutoModeIcon,
      };
    case "extended":
      return {
        label: "Extended",
        description: "Always locked open alongside page content.",
        icon: Pin,
      };
    case "minimized":
      return {
        label: "Collapsed",
        description: "Always locked in compact icon-only mode.",
        icon: PinOff,
      };
  }
}

/** Large visual preview illustration of a theme palette. */
function LargeThemePreview({ id }: { id: PaletteId }) {
  return (
    <div
      data-palette={id}
      aria-hidden="true"
      className="flex h-32 w-full overflow-hidden rounded-lg border border-border bg-background shadow-2xs sm:h-36"
    >
      {/* Simulated Sidebar */}
      <div className="flex w-1/4 flex-col justify-between border-r border-sidebar-border bg-sidebar p-2.5">
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-sidebar-foreground/80" />
            <span className="h-1.5 w-8 rounded-full bg-sidebar-foreground/60" />
          </div>
          <div className="mt-1 flex flex-col gap-1.5">
            <span className="h-2 w-full rounded-sm bg-sidebar-accent" />
            <span className="h-2 w-4/5 rounded-sm bg-sidebar-foreground/25" />
            <span className="h-2 w-3/4 rounded-sm bg-sidebar-foreground/25" />
          </div>
        </div>
        <div className="flex items-center gap-1.5 rounded-md bg-sidebar-muted p-1">
          <span className="size-2.5 shrink-0 rounded-full bg-sidebar-accent" />
          <span className="h-1.5 w-full rounded-full bg-sidebar-foreground/40" />
        </div>
      </div>

      {/* Simulated Main Workspace */}
      <div className="flex flex-1 flex-col gap-2.5 p-3">
        <div className="flex items-center justify-between">
          <span className="h-2.5 w-2/5 rounded-sm bg-foreground/75" />
          <span className="h-3 w-8 rounded-full bg-pill" />
        </div>
        <div className="grid flex-1 grid-cols-2 gap-2">
          <div className="flex flex-col justify-between rounded-md border border-border bg-card p-2">
            <span className="h-2 w-3/4 rounded-sm bg-course-1" />
            <span className="h-2 w-full rounded-sm bg-course-2" />
            <span className="h-1.5 w-1/2 rounded-sm bg-muted-foreground/30" />
          </div>
          <div className="flex flex-col justify-between rounded-md border border-border bg-card p-2">
            <span className="h-2 w-4/5 rounded-sm bg-course-3" />
            <span className="h-1.5 w-full rounded-sm bg-muted-foreground/30" />
            <span className="h-2 w-2/5 self-end rounded-sm bg-primary" />
          </div>
        </div>
      </div>
    </div>
  );
}

function PreferencesSection() {
  const { palette, setPalette } = usePalette();
  const { mode, cycleMode } = useSidebarMode();
  const { enabled: popupsEnabled, toggle: togglePopups } =
    useNotificationPopups();

  const sidebarMeta = getSidebarModeMeta(mode);
  const SidebarModeIcon = sidebarMeta.icon;

  return (
    <section className="rounded-xl border bg-card p-6 text-card-foreground">
      <h2 className="mb-5 font-heading text-base font-medium">Preferences</h2>

      <div className="flex flex-col gap-6 divide-y divide-border/60">
        {/* 1. Theme selection: 4 large images horizontally arranged */}
        <div className="flex flex-col gap-3">
          <div>
            <h3 className="text-sm font-semibold text-foreground">Theme</h3>
            <p className="text-xs text-muted-foreground">
              Choose one of the four color themes for your workspace.
            </p>
          </div>
          <div
            role="radiogroup"
            aria-label="Theme"
            className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
          >
            {PALETTES.map(({ id, label, description }) => {
              const isSelected = id === palette;

              return (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => setPalette(id)}
                  className={cn(
                    "group flex flex-col gap-3 rounded-xl border p-3 text-left transition-all outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                    isSelected
                      ? "border-primary bg-muted/60 ring-2 ring-primary/20"
                      : "border-border bg-card hover:border-foreground/30 hover:bg-muted/30",
                  )}
                >
                  <LargeThemePreview id={id} />
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="block text-sm font-semibold text-foreground">
                        {label}
                      </span>
                      <span className="mt-0.5 block text-xs text-muted-foreground">
                        {description}
                      </span>
                    </div>
                    <span
                      className={cn(
                        "flex size-5 shrink-0 items-center justify-center rounded-full border transition-colors",
                        isSelected
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-background text-transparent group-hover:border-foreground/40",
                      )}
                    >
                      <Check className="size-3" />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. Sidebar size cycling button */}
        <div className="flex flex-col justify-between gap-4 pt-6 sm:flex-row sm:items-center">
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-foreground">
              Sidebar size
            </h3>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {sidebarMeta.description} Click to cycle between automatic,
              extended, and collapsed.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={cycleMode}
            className="min-w-36 shrink-0 justify-center gap-2 font-medium capitalize"
          >
            <SidebarModeIcon className="size-4 shrink-0" />
            <span>{sidebarMeta.label}</span>
          </Button>
        </div>

        {/* 3. Notification popups enable/disable button */}
        <div className="flex flex-col justify-between gap-4 pt-6 sm:flex-row sm:items-center">
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-foreground">
              Notification popups
            </h3>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {popupsEnabled
                ? "Popup alerts are enabled for incoming high-importance notifications."
                : "Popup alerts are currently disabled."}
            </p>
          </div>
          <Button
            type="button"
            variant={popupsEnabled ? "default" : "outline"}
            onClick={togglePopups}
            aria-pressed={popupsEnabled}
            className="min-w-36 shrink-0 justify-center gap-2 font-medium"
          >
            {popupsEnabled ? (
              <>
                <Bell className="size-4 shrink-0" />
                <span>Enabled</span>
              </>
            ) : (
              <>
                <BellOff className="size-4 shrink-0" />
                <span>Disabled</span>
              </>
            )}
          </Button>
        </div>
      </div>
    </section>
  );
}

interface ProfileErrorProps {
  message: string;
  onRetry: () => void;
}

function ProfileError({ message, onRetry }: ProfileErrorProps) {
  return (
    <div className="flex flex-col items-start gap-3">
      <Alert>{message}</Alert>
      <Button variant="outline" onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}

export function Profile() {
  const { logout } = useAuth();
  const { state, retry } = useMyProfile();

  return (
    <div className="flex w-full flex-col gap-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="font-heading text-2xl font-medium">My Profile</h1>
        <LogoutButton onLogout={logout} />
      </div>

      {state.status === "loading" && (
        <IconLoader label="Loading your profile" />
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

      <PreferencesSection />
    </div>
  );
}
