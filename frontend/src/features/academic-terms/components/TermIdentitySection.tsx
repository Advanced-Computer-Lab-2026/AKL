import { formatTerm } from "@/lib/terms";
import { LockKeyhole } from "lucide-react";

import { SectionCard } from "@/components/SectionCard";
import { SelectField } from "@/components/SelectField";
import { TextField } from "@/components/TextField";
import { SEASON_LABEL, SEASONS, type Season } from "@/lib/academic-enums";

import type { TermFormField } from "../types";

interface TermIdentitySectionProps {
  academicYear: string;
  season: string;
  /** An existing term's year and season are fixed, so they are read-only. */
  isLocked: boolean;
  errorFor: (field: TermFormField) => string | undefined;
  onChange: (field: TermFormField, value: string) => void;
}

export function TermIdentitySection({
  academicYear,
  season,
  isLocked,
  errorFor,
  onChange,
}: TermIdentitySectionProps) {
  if (isLocked) {
    return (
      <SectionCard className="gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="mb-1 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
            Academic term
          </p>
          <h2 className="font-heading text-2xl font-semibold">
            {formatTerm({ season, academicYear })}
          </h2>
        </div>
        <p className="flex max-w-sm items-start gap-2 text-sm text-muted-foreground">
          <LockKeyhole aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          The academic year and season are fixed. You can update the dates
          below.
        </p>
      </SectionCard>
    );
  }

  return (
    <SectionCard title="Term details">
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField
          id="term-academic-year"
          label="Academic year"
          placeholder="2026-2027"
          autoComplete="off"
          value={academicYear}
          error={errorFor("academicYear")}
          onChange={(event) => onChange("academicYear", event.target.value)}
        />
        <SelectField
          id="term-season"
          label="Season"
          value={season}
          onChange={(event) => onChange("season", event.target.value as Season)}
        >
          {SEASONS.map((value) => (
            <option key={value} value={value}>
              {SEASON_LABEL[value]}
            </option>
          ))}
        </SelectField>
      </div>
      <p className="mt-3 text-sm text-muted-foreground">
        Use two consecutive years, such as 2026-2027. The academic year and
        season are fixed after creation.
      </p>
    </SectionCard>
  );
}
