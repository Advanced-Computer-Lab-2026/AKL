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
  return (
    <SectionCard title="Term">
      <div className="grid gap-4 md:grid-cols-2">
        <TextField
          id="term-academic-year"
          label="Academic year"
          placeholder="2026-2027"
          autoComplete="off"
          value={academicYear}
          disabled={isLocked}
          error={errorFor("academicYear")}
          onChange={(event) => onChange("academicYear", event.target.value)}
        />
        <SelectField
          id="term-season"
          label="Season"
          value={season}
          disabled={isLocked}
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
        {isLocked
          ? "The academic year and season can't be changed once a term exists. Create a new term instead."
          : "Two consecutive years joined by a hyphen. This can't be changed after the term is created."}
      </p>
    </SectionCard>
  );
}
