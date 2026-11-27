import { ListEmptyState } from "@/components/ListEmptyState";
import { ListPanel } from "@/components/ListPanel";
import { PageHeader } from "@/components/PageHeader";
import {
  AcademicHistoryView,
  TranscriptView,
} from "@/features/academic-history";
import { useAuth } from "@/hooks/useAuth";

const TITLES = {
  "academic-history": "Academic History",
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

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <PageHeader title={TITLES[page]} />
      {user?.studentProfile?.studentType !== "ADVISING" ? (
        <ListPanel
          title={TITLES[page]}
          isTitleVisible={false}
          className="flex-1"
        >
          <ListEmptyState
            size="page"
            message="Academic history and transcripts are available to advising students."
          />
        </ListPanel>
      ) : page === "academic-history" ? (
        <AcademicHistoryView target={{ kind: "self" }} />
      ) : (
        <TranscriptView target={{ kind: "self" }} />
      )}
    </div>
  );
}
