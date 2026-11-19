import { MultiSelectField } from "@/components/MultiSelectField";
import { SEASON_LABEL, SEASONS, type Season } from "@/lib/academic-enums";

import type { TermFilters } from "../filters";
import { TERM_STATUS_LABEL } from "../labels";
import type { TermStatus } from "../types";

interface TermFilterFieldsProps {
  value: TermFilters;
  onChange: (changes: Partial<TermFilters>) => void;
}

const STATUSES = Object.keys(TERM_STATUS_LABEL) as TermStatus[];

/** The terms list's filter dropdowns, shown in the shared filter panel. */
export function TermFilterFields({ value, onChange }: TermFilterFieldsProps) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <MultiSelectField
        id="terms-season"
        label="Season"
        value={value.season}
        placeholder="All seasons"
        options={SEASONS.map((season) => ({
          value: season,
          label: SEASON_LABEL[season],
        }))}
        onChange={(val) => onChange({ season: val as Season[] })}
      />
      <MultiSelectField
        id="terms-status"
        label="Status"
        value={value.status}
        placeholder="All statuses"
        options={STATUSES.map((status) => ({
          value: status,
          label: TERM_STATUS_LABEL[status],
        }))}
        onChange={(val) => onChange({ status: val as TermStatus[] })}
      />
    </div>
  );
}
