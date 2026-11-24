import { useState } from "react";
import { Link } from "react-router";
import { Alert } from "@/components/Alert";
import { SectionCard } from "@/components/SectionCard";
import { SelectField } from "@/components/SelectField";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useApiResource } from "@/hooks/useApiResource";
import { apiRequest } from "@/lib/api";
import { ADMIN_OFFERINGS_ROUTE } from "@/lib/navigation";
import type { AcademicTerm } from "@/features/academic-terms/types";
import { formatClockRange } from "@/lib/dateTime";
interface Conflict {
  offering: string;
  slot: string;
  conflictingOffering: string;
  kinds: string[];
  day: string;
  startTime: string;
  endTime: string;
  room: string;
}
interface CopyResult {
  copied: { offering: string }[];
  skipped: { offering: string }[];
  conflicts: Conflict[];
}
function ConflictList({ conflicts }: { conflicts: Conflict[] }) {
  return (
    <ul className="mt-2 flex flex-col gap-2">
      {conflicts.map((c, i) => (
        <li key={`${c.slot}-${i}`}>
          {c.kinds
            .map((k) => (k === "ROOM" ? "Room" : "Instructor"))
            .join(" and ")}{" "}
          conflict: {c.day} {formatClockRange(c.startTime, c.endTime)}, room{" "}
          {c.room}.{" "}
          <Link
            className="underline"
            to={`${ADMIN_OFFERINGS_ROUTE}/${c.offering}`}
          >
            Review offering
          </Link>
        </li>
      ))}
    </ul>
  );
}
const fetchConflicts = (token: string, id: string) =>
  apiRequest<Conflict[]>(`/course-offerings/${id}/conflicts`, { token });
export function OfferingConflicts({ offeringId }: { offeringId: string }) {
  const { state } = useApiResource(fetchConflicts, offeringId);
  if (state.status === "error") return <Alert>{state.message}</Alert>;
  if (state.status !== "ready" || !state.data.length) return null;
  return (
    <Alert variant="info">
      <p>Review room and instructor conflicts before publishing.</p>
      <ConflictList conflicts={state.data} />
    </Alert>
  );
}
export function CopyOfferingsForm({
  terms,
  targetTermId,
  onCopied,
}: {
  terms: AcademicTerm[];
  targetTermId: string;
  onCopied: () => void;
}) {
  const { token } = useAuth();
  const [year, setYear] = useState("");
  const [season, setSeason] = useState("WINTER");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<CopyResult | null>(null);
  const target = terms.find((t) => t.id === targetTermId);
  const previous = terms.filter(
    (t) => target && t.termStart < target.termStart,
  );
  const years = [...new Set(previous.map((t) => t.academicYear))]
    .sort()
    .reverse();
  const source = previous.find(
    (t) => t.academicYear === year && t.season === season,
  );
  return (
    <SectionCard title="Copy offerings from a previous term">
      <p className="mb-3 text-sm text-muted-foreground">
        Copy into{" "}
        {target
          ? `${target.season} ${target.academicYear}`
          : "the selected target term"}
        . Existing courses are skipped. Copies are unpublished drafts; review
        and publish each offering before scheduling.
      </p>
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!token || !source || busy) return;
          setBusy(true);
          setError("");
          setResult(null);
          try {
            setResult(
              await apiRequest<CopyResult>("/course-offerings/duplicate", {
                token,
                method: "POST",
                body: {
                  sourceAcademicYear: year,
                  sourceSeason: season,
                  targetTermId,
                },
              }),
            );
            onCopied();
          } catch (e) {
            setError(
              e instanceof Error ? e.message : "Could not copy offerings.",
            );
          } finally {
            setBusy(false);
          }
        }}
      >
        <SelectField
          id="copy-source-year"
          label="Source academic year"
          value={year}
          onChange={(e) => setYear(e.target.value)}
          disabled={busy}
        >
          <option value="">Choose year</option>
          {years.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </SelectField>
        <SelectField
          id="copy-source-season"
          label="Source season"
          value={season}
          onChange={(e) => setSeason(e.target.value)}
          disabled={busy}
        >
          {["WINTER", "SPRING", "SUMMER"].map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </SelectField>
        <Button type="submit" disabled={busy || !source}>
          {busy ? "Copying…" : "Copy as unpublished drafts"}
        </Button>
      </form>
      {error && <Alert>{error}</Alert>}
      {result && (
        <div role="status" className="mt-4">
          <p>
            {result.copied.length} copied as unpublished drafts;{" "}
            {result.skipped.length} skipped because they already exist.
          </p>
          <ConflictList conflicts={result.conflicts} />
        </div>
      )}
    </SectionCard>
  );
}
