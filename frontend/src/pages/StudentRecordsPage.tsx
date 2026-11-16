import { Link, useParams } from "react-router";

import { Alert } from "@/components/Alert";
import { IconLoader } from "@/components/IconLoader";
import { Button } from "@/components/ui/button";
import {
  AcademicHistoryView,
  MandatoryCoursesView,
  TranscriptView,
} from "@/features/academic-history";
import { StudentExtraHoursView } from "@/features/extra-hours";
import { StudentPreferencesView } from "@/features/scheduling-preferences";
import { useAuth } from "@/hooks/useAuth";
import { useWorkspaceStudent } from "@/hooks/useWorkspaceStudent";
import {
  extraHoursRequestPath,
  isStudentViewerRole,
  type StudentRecordPage,
  type StudentViewerRole,
} from "@/lib/routes";

/**
 * The "Extra hours" tab: the student's extra-hours requests. Coordinators
 * decide them here too; advisors can start a new one.
 */
function ExtraHoursTab({
  role,
  studentId,
}: {
  role: StudentViewerRole;
  studentId: string;
}) {
  // The list filters by GUC student ID, which the page around the tab loads.
  const student = useWorkspaceStudent();

  if (!student) return <IconLoader label="Loading extra-hours requests" />;
  if (!student.studentId) {
    return (
      <Alert variant="info">
        This student has no student ID, so their requests can&apos;t be listed.
      </Alert>
    );
  }
  return (
    <StudentExtraHoursView
      studentId={student.studentId}
      canDecide={role === "COORDINATOR"}
      action={
        role === "ADVISOR" && (
          <Button
            variant="outline"
            nativeButton={false}
            render={<Link to={extraHoursRequestPath(studentId)} />}
          >
            Request extra hours
          </Button>
        )
      }
    />
  );
}

function RecordContent({
  page,
  role,
  studentId,
}: {
  page: StudentRecordPage;
  role: StudentViewerRole;
  studentId: string;
}) {
  switch (page) {
    case "academic-history":
      return <AcademicHistoryView target={{ kind: "student", studentId }} />;
    case "transcript":
      return <TranscriptView target={{ kind: "student", studentId }} />;
    case "mandatory-courses":
      return <MandatoryCoursesView studentId={studentId} />;
    case "preferences":
      return <StudentPreferencesView studentId={studentId} />;
    case "extra-hours":
      return <ExtraHoursTab role={role} studentId={studentId} />;
  }
}

interface StudentRecordsPageProps {
  page: StudentRecordPage;
}

/** Advisors and coordinators viewing an advising student's records. */
export function StudentRecordsPage({ page }: StudentRecordsPageProps) {
  const { user } = useAuth();
  const { studentId = "" } = useParams();

  if (!user || !isStudentViewerRole(user.role)) return null;

  return <RecordContent page={page} role={user.role} studentId={studentId} />;
}
