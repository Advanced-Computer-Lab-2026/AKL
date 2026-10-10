import * as React from "react";
import { ArrowLeft } from "lucide-react";
import { Link, Outlet, useLocation, useNavigate, useParams } from "react-router";

import { RecordTabs } from "@/components/RecordTabs";
import { Button, buttonVariants } from "@/components/ui/button";
import { useAdvisingStudent } from "@/features/advising-students";
import { fetchDirectoryStudent } from "@/features/student-directory/api";
import { useApiResource } from "@/hooks/useApiResource";
import { useAuth } from "@/hooks/useAuth";
import type { Role } from "@/lib/auth-types";
import {
  isStudentViewerRole,
  STUDENT_RECORD_PAGES,
  studentListPath,
  studentPagePath,
  studentRecordPath,
  type StudentRecordPage,
} from "@/lib/routes";

const RECORD_TAB_LABEL: Record<StudentRecordPage, string> = {
  "academic-history": "Academic history",
  transcript: "Transcript",
  "mandatory-courses": "Mandatory courses",
  preferences: "Preferences",
};

function BackToStudents({ role }: { role: Role }) {
  const location = useLocation();
  const navigate = useNavigate();
  // Decided once, when the page opens: switching tabs replaces the history
  // entry, so a later location key says nothing about where we came from.
  const [cameFromApp] = React.useState(() => location.key !== "default");

  // Opened from the list: go back so its search, filters and page are kept.
  // Opened directly (no earlier page in the app): link to the list instead.
  return cameFromApp ? (
    <Button
      variant="outline"
      size="lg"
      className="self-start"
      onClick={() => navigate(-1)}
    >
      <ArrowLeft />
      Back to students
    </Button>
  ) : (
    <Link
      to={studentListPath(role)}
      className={buttonVariants({
        variant: "outline",
        size: "lg",
        className: "self-start",
      })}
    >
      <ArrowLeft />
      Back to students
    </Link>
  );
}

interface StudentTabsProps {
  role: Role;
  studentId: string;
  /** Only advising students have an academic history. */
  isAdvising: boolean;
}

/**
 * Details and Schedule for every student; for advising students, one tab each
 * for Academic history, Transcript, Mandatory courses and Preferences, and only
 * for the roles allowed to read them (not the administrator).
 */
function StudentTabs({ role, studentId, isAdvising }: StudentTabsProps) {
  const canSeeRecords = isStudentViewerRole(role) && isAdvising;

  return (
    <RecordTabs
      label="Student pages"
      tabs={[
        { label: "Details", to: studentPagePath(role, studentId) },
        {
          label: "Schedule",
          to: studentPagePath(role, studentId, "schedule"),
        },
        ...(canSeeRecords
          ? STUDENT_RECORD_PAGES.map((page) => ({
              label: RECORD_TAB_LABEL[page],
              to: studentRecordPath(role, page, studentId),
            }))
          : []),
      ]}
    />
  );
}

interface StudentFrameProps {
  role: Role;
  studentId: string;
  isAdvising: boolean;
  /** Known once the student has loaded. */
  student: { fullName: string; studentId: string | null; email: string } | null;
  children: React.ReactNode;
}

function StudentFrame({
  role,
  studentId,
  isAdvising,
  student,
  children,
}: StudentFrameProps) {
  return (
    <div className="flex h-full min-h-0 flex-col gap-4">
      <BackToStudents role={role} />

      {student && (
        <header className="min-w-0">
          <h1 className="font-heading text-3xl font-semibold">
            {student.fullName}
          </h1>
          <p className="mt-1 break-all text-muted-foreground">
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
        </header>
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
      <Outlet />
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

  return (
    <StudentFrame
      role={role}
      studentId={studentId}
      isAdvising={student?.studentProfile.studentType === "ADVISING"}
      student={
        student && {
          fullName: student.fullName,
          studentId: student.studentProfile.studentId,
          email: student.email,
        }
      }
    >
      <Outlet />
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
