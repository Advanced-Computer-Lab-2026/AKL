import { useParams } from "react-router";

import {
  AcademicHistoryView,
  MandatoryCoursesView,
  TranscriptView,
} from "@/features/academic-history";
import { useAdvisingStudent } from "@/features/advising-students";
import {
  RequestExtraHoursButton,
  StudentExtraHoursView,
} from "@/features/extra-hours";
import { ExitExamView } from "@/features/graduation-plans";
import { StudentPreferencesView } from "@/features/scheduling-preferences";
import { useAuth } from "@/hooks/useAuth";
import type { Role } from "@/lib/auth-types";
import {
  isStudentViewerRole,
  type StudentRecordPage,
} from "@/lib/routes";

function AdvisorExtraHoursTab({ studentId }: { studentId: string }) {
  const { student } = useAdvisingStudent(studentId);
  const isMine = student?.isMine === true;

  return (
    <StudentExtraHoursView
      studentId={studentId}
      canDecide={false}
      action={
        student ? (
          isMine ? (
            <RequestExtraHoursButton studentId={studentId} isLarge />
          ) : (
            <span className="self-center text-sm text-muted-foreground">
              Assigned advisor only
            </span>
          )
        ) : undefined
      }
    />
  );
}

/**
 * The "Extra hours" tab: the student's extra-hours requests. Coordinators
 * decide them here too; the assigned advisor can start a new one.
 */
function ExtraHoursTab({
  role,
  studentId,
}: {
  role: Role;
  studentId: string;
}) {
  if (role === "ADVISOR") {
    return <AdvisorExtraHoursTab studentId={studentId} />;
  }
  return (
    <StudentExtraHoursView
      studentId={studentId}
      canDecide={role === "COORDINATOR"}
    />
  );
}

function RecordContent({
  page,
  role,
  studentId,
}: {
  page: StudentRecordPage;
  role: Role;
  studentId: string;
}) {
  switch (page) {
    case "academic-history":
      return <AcademicHistoryView target={{ kind: "student", studentId }} />;
    case "transcript":
      return <TranscriptView target={{ kind: "student", studentId }} />;
    case "mandatory-courses":
      return <MandatoryCoursesView studentId={studentId} />;
    case "exit-exam":
      return <ExitExamView studentId={studentId} />;
    case "preferences":
      return <StudentPreferencesView studentId={studentId} fullPage />;
    case "extra-hours":
      return <ExtraHoursTab role={role} studentId={studentId} />;
  }
}

interface StudentRecordsPageProps {
  page: StudentRecordPage;
}

/** Staff viewing advising-student records allowed for their role. */
export function StudentRecordsPage({ page }: StudentRecordsPageProps) {
  const { user } = useAuth();
  const { studentId = "" } = useParams();

  if (
    !user ||
    (!isStudentViewerRole(user.role) &&
      !(user.role === "ADMINISTRATOR" && page === "extra-hours"))
  )
    return null;

  return <RecordContent page={page} role={user.role} studentId={studentId} />;
}
