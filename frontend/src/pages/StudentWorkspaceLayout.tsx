import * as React from "react";
import { Outlet, useLocation, useParams } from "react-router";

import { BackLink } from "@/components/BackLink";
import { RecordTabs } from "@/components/RecordTabs";
import { StatusPill } from "@/components/StatusPill";
import { useAdvisingStudent } from "@/features/advising-students";
import { fetchDirectoryStudent } from "@/features/student-directory";
import { useApiResource } from "@/hooks/useApiResource";
import { useAuth } from "@/hooks/useAuth";
import type { WorkspaceStudent } from "@/hooks/useWorkspaceStudent";
import type { Role } from "@/lib/auth-types";
import { initials } from "@/lib/initials";
import {
  isStudentViewerRole,
  STUDENT_RECORD_PAGES,
  studentListPath,
  studentPagePath,
  studentRecordPath,
  type StudentRecordPage,
} from "@/lib/routes";

const RECORD_TAB_LABEL: Record<StudentRecordPage, string> = {
  "academic-history": "Academic History",
  transcript: "Transcript",
  "mandatory-courses": "Mandatory Courses",
  "exit-exam": "Exit Exam",
  preferences: "Preferences",
  "extra-hours": "Extra Hours",
};

function BackToStudents({ role }: { role: Role }) {
  return <BackLink to={studentListPath(role)}>Back to students</BackLink>;
}

function StudentHeader({ student }: { student: WorkspaceStudent }) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-4 print:gap-2">
      <div className="flex min-w-0 items-center gap-4 print:items-baseline print:gap-2.5">
        <span
          aria-hidden="true"
          className="flex size-16 shrink-0 items-center justify-center rounded-full border border-border bg-pill font-heading text-xl font-semibold text-pill-foreground print:hidden"
        >
          {initials(student.fullName)}
        </span>
        <div className="min-w-0 print:flex print:flex-wrap print:items-baseline print:gap-x-2.5">
          <h1 className="font-heading text-3xl font-semibold print:text-base print:leading-tight">
            {student.fullName}
          </h1>
          <p className="mt-1 break-all text-muted-foreground print:mt-0 print:text-xs print:leading-tight">
            {student.studentId && (
              <span className="tabular-nums">{student.studentId} · </span>
            )}
            <a
              href={`mailto:${student.email}`}
              className="rounded-sm underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              {student.email}
            </a>
          </p>
        </div>
      </div>
      <StatusPill tone={student.isActive ? "on" : "off"}>
        {student.isActive ? "Active account" : "Inactive account"}
      </StatusPill>
    </header>
  );
}

interface StudentTabsProps {
  role: Role;
  studentId: string;
  /** Only advising students have an academic history. */
  isAdvising: boolean;
}

/**
 * Details and Schedule for every student. Advising students also get record
 * tabs for their role: admins see Extra hours, advisors see the other records,
 * and coordinators see all of them.
 */
function StudentTabs({ role, studentId, isAdvising }: StudentTabsProps) {
  const recordPages =
    role === "COORDINATOR"
      ? STUDENT_RECORD_PAGES
      : role === "ADVISOR"
        ? STUDENT_RECORD_PAGES.filter((page) => page !== "extra-hours")
        : role === "ADMINISTRATOR"
          ? (["extra-hours"] as const)
          : [];
  const recordTabs =
    isAdvising && isStudentViewerRole(role)
      ? recordPages.map((page) => ({
          label: RECORD_TAB_LABEL[page],
          to: studentRecordPath(role, page, studentId),
        }))
      : [];
  const adminRecordTabs =
    isAdvising && role === "ADMINISTRATOR"
      ? [
          {
            label: RECORD_TAB_LABEL["extra-hours"],
            to: `${studentPagePath(role, studentId)}/extra-hours`,
          },
        ]
      : [];

  return (
    <RecordTabs
      label="Student pages"
      tabs={[
        { label: "Details", to: studentPagePath(role, studentId) },
        {
          label: "Schedule",
          to: studentPagePath(role, studentId, "schedule"),
        },
        ...((role === "COORDINATOR" || role === "ADMINISTRATOR") && isAdvising
          ? [
              {
                label: "Schedule history",
                to: studentPagePath(role, studentId, "schedule-history"),
              },
            ]
          : []),
        ...recordTabs,
        ...adminRecordTabs,
      ]}
    />
  );
}

interface StudentFrameProps {
  role: Role;
  studentId: string;
  isAdvising: boolean;
  /** Known once the student has loaded. */
  student: WorkspaceStudent | null;
  children: React.ReactNode;
}

function StudentFrame({
  role,
  studentId,
  isAdvising,
  student,
  children,
}: StudentFrameProps) {
  // The name the list passed along, shown until the student loads.
  const pendingName = (useLocation().state as { title?: string } | null)?.title;

  return (
    <div className="flex h-full min-h-0 flex-col gap-4">
      <BackToStudents role={role} />

      {student ? (
        <StudentHeader student={student} />
      ) : (
        pendingName && (
          <h1
            data-page-title
            className="w-fit font-heading text-3xl font-semibold"
          >
            {pendingName}
          </h1>
        )
      )}

      <StudentTabs role={role} studentId={studentId} isAdvising={isAdvising} />

      <div className="flex min-h-0 flex-1 flex-col">{children}</div>
    </div>
  );
}

/** An advisor opens advising students only, so every tab is there. */
function AdvisorStudentPages({ studentId }: { studentId: string }) {
  // Only the name, ID and email for the header; each tab loads its own data.
  const { student } = useAdvisingStudent(studentId);

  return (
    <StudentFrame
      role="ADVISOR"
      studentId={studentId}
      isAdvising
      student={student}
    >
      <Outlet context={student satisfies WorkspaceStudent | null} />
    </StudentFrame>
  );
}

/** The coordinator and administrator open any student; the type decides the tabs. */
function StaffStudentPages({
  role,
  studentId,
}: {
  role: Role;
  studentId: string;
}) {
  const { state } = useApiResource(fetchDirectoryStudent, studentId);
  const student = state.status === "ready" ? state.data : null;
  // Set once the Details tab (de)activates the account; until then, as loaded.
  const [changed, setChanged] = React.useState<{
    studentId: string;
    isActive: boolean;
  } | null>(null);
  const summary: WorkspaceStudent | null = student && {
    fullName: student.fullName,
    studentId: student.studentProfile.studentId,
    email: student.email,
    isActive:
      changed?.studentId === studentId ? changed.isActive : student.isActive,
    onAccountStatusChange: (isActive) => setChanged({ studentId, isActive }),
  };

  return (
    <StudentFrame
      role={role}
      studentId={studentId}
      isAdvising={student?.studentProfile.studentType === "ADVISING"}
      student={summary}
    >
      <Outlet context={summary} />
    </StudentFrame>
  );
}

/**
 * The page around one student, for every staff role: a back button, the
 * student's name, the tabs, and the open tab below.
 */
export function StudentWorkspaceLayout() {
  const { user } = useAuth();
  const { studentId = "" } = useParams();

  if (!user) return null;
  return user.role === "ADVISOR" ? (
    <AdvisorStudentPages studentId={studentId} />
  ) : (
    <StaffStudentPages role={user.role} studentId={studentId} />
  );
}
