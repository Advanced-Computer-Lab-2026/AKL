import { Alert } from "@/components/Alert";
import { PageHeader } from "@/components/PageHeader";
import {
  AcademicHistoryView,
  TranscriptView,
} from "@/features/academic-history";
import { useAuth } from "@/hooks/useAuth";

const TITLES = {
  "academic-history": "Academic history",
  transcript: "Transcript",
} as const;

interface MyRecordsPageProps {
  page: "academic-history" | "transcript";
}

/**
 * An advising student's own academic history or transcript. Each is its own
 * page, opened from the sidebar; there are no tabs between them.
 */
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
      <PageHeader title={TITLES[page]} />
      {page === "academic-history" ? (
        <AcademicHistoryView target={{ kind: "self" }} />
      ) : (
        <TranscriptView target={{ kind: "self" }} />
      )}
    </div>
  );
}
