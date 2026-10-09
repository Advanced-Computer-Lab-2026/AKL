import { ArrowLeft } from "lucide-react";
import { Link, useLocation, useNavigate, useParams } from "react-router";

import { RecordTabs } from "@/components/RecordTabs";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  AcademicHistoryView,
  MandatoryCoursesView,
  TranscriptView,
} from "@/features/academic-history";
import { StudentPreferencesView } from "@/features/scheduling-preferences";
import { useAuth } from "@/hooks/useAuth";
import { ROLE_HOME } from "@/lib/auth-types";
import {
  isStudentViewerRole,
  studentRecordPath,
  type StudentRecordPage,
} from "@/lib/routes";

const TABS: readonly { page: StudentRecordPage; label: string }[] = [
  { page: "academic-history", label: "Academic history" },
  { page: "transcript", label: "Transcript" },
  { page: "mandatory-courses", label: "Mandatory courses" },
  { page: "preferences", label: "Preferences" },
];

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
  const location = useLocation();
  const navigate = useNavigate();

  if (!user || !isStudentViewerRole(user.role)) return null;

  const role = user.role;
  // Opened from a list: go back so its tab, page and search are kept.
  // Opened directly (no earlier page in the app): link to the list instead.
  const cameFromApp = location.key !== "default";

  return (
    <div className="flex flex-col gap-4">
      {cameFromApp ? (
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
          to={`${ROLE_HOME[role]}/students`}
          className={buttonVariants({
            variant: "outline",
            size: "lg",
            className: "self-start",
          })}
        >
          <ArrowLeft />
          Back to students
        </Link>
      )}

      <RecordTabs
        label="Student records"
        tabs={TABS.map(({ page: tabPage, label }) => ({
          label,
          to: studentRecordPath(role, tabPage, studentId),
        }))}
      />

      <RecordContent page={page} studentId={studentId} />
    </div>
  );
}
