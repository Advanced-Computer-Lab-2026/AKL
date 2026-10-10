import { useParams } from "react-router";

import {
  AcademicHistoryView,
  MandatoryCoursesView,
  TranscriptView,
} from "@/features/academic-history";
import { StudentPreferencesView } from "@/features/scheduling-preferences";
import { useAuth } from "@/hooks/useAuth";
import { isStudentViewerRole, type StudentRecordPage } from "@/lib/routes";

function RecordContent({
  page,
  studentId,
}: {
  page: StudentRecordPage;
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

  return <RecordContent page={page} studentId={studentId} />;
}
