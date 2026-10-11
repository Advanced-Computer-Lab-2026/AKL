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
          <p className="rounded-2xl border border-border bg-card p-5 text-muted-foreground">
            No exam results have been recorded for{" "}
            {formatAcademicYear(transcript.academicYear)} yet.
          </p>
        ) : (
          <div className="flex flex-col gap-6">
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
