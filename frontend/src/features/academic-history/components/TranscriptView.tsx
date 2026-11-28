import { FileText } from "lucide-react";
import { useSearchParams } from "react-router";

import { ListEmptyState } from "@/components/ListEmptyState";
import { ResourceContent } from "@/components/ResourceContent";
import { SelectField } from "@/components/SelectField";
import { useApiResource } from "@/hooks/useApiResource";

import {
  fetchTranscriptPage,
  studentBasePath,
  type HistoryTarget,
} from "../api";
import { cumulativeGpa, termCreditHours } from "../gpa";
import { SEASON_LABEL, formatAcademicYear, formatTerm } from "../labels";
import type { Transcript, TranscriptTerm } from "../types";
import { DownloadTranscriptButton } from "./DownloadTranscriptButton";
import { TranscriptStats } from "./TranscriptStats";
import { TranscriptTermSection } from "./TranscriptTermSection";

interface TranscriptViewProps {
  target: HistoryTarget;
}

interface TermOption {
  /** "2025-2026-SPRING": the dropdown value and the ?term= in the URL. */
  id: string;
  academicYear: string;
  term: TranscriptTerm;
}

/** Every attended term, newest first: a year's summer, then spring, then winter. */
function listTerms(transcripts: Transcript[]): TermOption[] {
  return transcripts
    .flatMap(({ academicYear, terms }) =>
      terms.map((term) => ({
        id: `${academicYear}-${term.season}`,
        academicYear,
        term,
      })),
    )
    .reverse();
}

/**
 * #55 and #56: pick an attended term, see its results, and download its year's
 * transcript as a PDF. The term lives in the URL (?term=2025-2026-SPRING).
 */
export function TranscriptView({ target }: TranscriptViewProps) {
  const { state, reload } = useApiResource(
    fetchTranscriptPage,
    studentBasePath(target),
  );
  const [params, setParams] = useSearchParams();

  return (
    <ResourceContent
      state={state}
      onRetry={reload}
      loadingLabel="Loading transcript"
    >
      {({ transcripts, gpa, completedCreditHours }) => {
        const options = listTerms(transcripts);
        if (options.length === 0) {
          return (
            <ListEmptyState
              size="page"
              icon={FileText}
              message="There's no transcript yet. It appears once exam results are recorded."
              className="m-0 rounded-2xl border border-border bg-card"
            />
          );
        }

        // Unknown or missing ?term= falls back to the most recent term.
        const selected =
          options.find((option) => option.id === params.get("term")) ??
          options[0];
        // options are newest first; the GPA needs oldest first.
        const termsThroughSelected = options
          .slice(options.indexOf(selected))
          .reverse()
          .map((option) => option.term);

        return (
          <div className="flex flex-col gap-6">
            <div className="flex flex-wrap items-end gap-4 rounded-2xl border border-border bg-card p-5 sm:p-6">
              <div className="flex flex-wrap items-end gap-3">
                <div className="w-56">
                  <SelectField
                    id="transcript-term"
                    label="Term"
                    value={selected.id}
                    onChange={(event) =>
                      setParams({ term: event.target.value }, { replace: true })
                    }
                  >
                    {options.map((option) => (
                      <option key={option.id} value={option.id}>
                        {SEASON_LABEL[option.term.season]}{" "}
                        {formatAcademicYear(option.academicYear)}
                      </option>
                    ))}
                  </SelectField>
                </div>
                {/* The backend's PDF covers a whole academic year. */}
                <DownloadTranscriptButton
                  target={target}
                  academicYear={selected.academicYear}
                />
              </div>
            </div>

            <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_16rem]">
              <div className="min-w-0">
                <TranscriptTermSection
                  key={selected.id}
                  term={selected.term}
                  academicYear={selected.academicYear}
                />
              </div>

              <TranscriptStats
                gpa={gpa}
                completedCreditHours={completedCreditHours}
                gpaThroughTerm={cumulativeGpa(termsThroughSelected)}
                termName={formatTerm({
                  season: selected.term.season,
                  academicYear: selected.academicYear,
                })}
                hours={termCreditHours(selected.term)}
              />
            </div>
          </div>
        );
      }}
    </ResourceContent>
  );
}
