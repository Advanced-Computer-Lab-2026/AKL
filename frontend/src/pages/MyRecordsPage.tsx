import { Alert } from "@/components/Alert";
import { RecordTabs } from "@/components/RecordTabs";
import {
  AcademicHistoryView,
  TranscriptView,
} from "@/features/academic-history";
import { useAuth } from "@/hooks/useAuth";
import { MY_ACADEMIC_HISTORY_PATH, MY_TRANSCRIPT_PATH } from "@/lib/routes";

const TABS = [
  { label: "Academic history", to: MY_ACADEMIC_HISTORY_PATH },
  { label: "Transcript", to: MY_TRANSCRIPT_PATH },
] as const;

interface MyRecordsPageProps {
  page: "academic-history" | "transcript";
}

/** An advising student's own academic history and transcript. */
export function MyRecordsPage({ page }: MyRecordsPageProps) {
  const { user } = useAuth();

  if (user?.studentProfile?.studentType !== "ADVISING") {
    return (
      <Alert variant="info" className="max-w-xl">
        Academic history and transcripts are available to advising students.
      </Alert>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <RecordTabs label="My records" tabs={TABS} />
      {page === "academic-history" ? (
        <AcademicHistoryView target={{ kind: "self" }} />
      ) : (
        <TranscriptView target={{ kind: "self" }} />
      )}
    </div>
  );
}
