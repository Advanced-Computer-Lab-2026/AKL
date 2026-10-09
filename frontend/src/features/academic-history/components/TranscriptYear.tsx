import { ResourceContent } from "@/components/ResourceContent";
import { useApiResource } from "@/hooks/useApiResource";

import { fetchTranscript, transcriptPath, type HistoryTarget } from "../api";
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
      {(transcript) => (
        <div className="flex flex-col gap-6">
          {transcript.terms.map((term) => (
            <TranscriptTermSection
              key={term.season}
              term={term}
              academicYear={transcript.academicYear}
            />
          ))}
        </div>
      )}
    </ResourceContent>
  );
}
