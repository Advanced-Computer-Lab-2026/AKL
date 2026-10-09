import { useSearchParams } from "react-router";

import { Alert } from "@/components/Alert";
import { ResourceContent } from "@/components/ResourceContent";
import { SelectField } from "@/components/SelectField";
import { useApiResource } from "@/hooks/useApiResource";

import {
  fetchTranscriptYears,
  transcriptYearsPath,
  type HistoryTarget,
} from "../api";
import { formatAcademicYear, formatMajor } from "../labels";
import { DownloadTranscriptButton } from "./DownloadTranscriptButton";
import { TranscriptYear } from "./TranscriptYear";

interface TranscriptViewProps {
  target: HistoryTarget;
}

/**
 * #55 and #56: pick an attended academic year, see its transcript, and
 * download it as a PDF. The year lives in the URL (?year=2025-2026).
 */
export function TranscriptView({ target }: TranscriptViewProps) {
  const { state, reload } = useApiResource(
    fetchTranscriptYears,
    transcriptYearsPath(target),
  );
  const [params, setParams] = useSearchParams();

  return (
    <ResourceContent
      state={state}
      onRetry={reload}
      loadingLabel="Loading transcript"
    >
      {({ student, academicYears }) => {
        if (academicYears.length === 0) {
          return (
            <Alert variant="info" className="max-w-xl">
              There's no transcript yet. It appears once exam results are
              recorded.
            </Alert>
          );
        }

        // Unknown or missing ?year= falls back to the most recent year.
        const requested = params.get("year");
        const academicYear =
          requested && academicYears.includes(requested)
            ? requested
            : academicYears[academicYears.length - 1];

        return (
          <div className="flex max-w-5xl flex-col gap-6">
            <div className="flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-border bg-card p-5 sm:p-6">
              <div className="min-w-0">
                <h2 className="font-heading text-xl font-semibold">
                  {student.fullName}
                </h2>
                <p className="text-sm text-muted-foreground">
                  {student.studentId} · {formatMajor(student.major)}
                </p>
              </div>
              <div className="flex flex-wrap items-end gap-3">
                <div className="w-48">
                  <SelectField
                    id="transcript-year"
                    label="Academic year"
                    value={academicYear}
                    onChange={(event) =>
                      setParams({ year: event.target.value }, { replace: true })
                    }
                  >
                    {academicYears.toReversed().map((year) => (
                      <option key={year} value={year}>
                        {formatAcademicYear(year)}
                      </option>
                    ))}
                  </SelectField>
                </div>
                <DownloadTranscriptButton
                  target={target}
                  academicYear={academicYear}
                />
              </div>
            </div>

            <TranscriptYear
              key={academicYear}
              target={target}
              academicYear={academicYear}
            />
          </div>
        );
      }}
    </ResourceContent>
  );
}
