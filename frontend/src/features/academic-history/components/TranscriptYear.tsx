import { FileText } from "lucide-react";
import { ListEmptyState } from "@/components/ListEmptyState";
import { ResourceContent } from "@/components/ResourceContent";
import { useApiResource } from "@/hooks/useApiResource";

import { fetchTranscript, transcriptPath, type HistoryTarget } from "../api";
import { formatAcademicYear } from "../labels";
import { TranscriptTermSection } from "./TranscriptTermSection";

interface TranscriptYearProps {
  target: HistoryTarget;
  academicYear: string;
}

/** The transcript of one academic year. Give it a `key` per year. */
export function TranscriptYear({ target, academicYear }: TranscriptYearProps) {
  const { state, reload } = useApiResource(
    fetchTranscript,
    transcriptPath(target, academicYear),
  );

  return (
    <ResourceContent
      state={state}
      onRetry={reload}
      loadingLabel="Loading transcript"
    >
      {(transcript) =>
        // A year can count as attended (e.g. the current one) before any
        // exam result is recorded in it.
        transcript.terms.length === 0 ? (
          <ListEmptyState
            icon={FileText}
            message={`No exam results have been recorded for ${formatAcademicYear(transcript.academicYear)} yet.`}
            className="m-0"
          />
        ) : (
          // Winter and spring sit side by side; summer, or a lone term, gets the full row.
          <div className="grid items-start gap-6 xl:grid-cols-2">
            {transcript.terms.map((term) => (
              <TranscriptTermSection
                key={term.season}
                term={term}
                academicYear={transcript.academicYear}
              />
            ))}
          </div>
        )
      }
    </ResourceContent>
  );
}
