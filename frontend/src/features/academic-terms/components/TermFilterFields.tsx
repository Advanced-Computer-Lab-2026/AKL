import { SelectField } from "@/components/SelectField";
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
      <SelectField
        id="terms-season"
        label="Season"
        value={value.season}
        onChange={(event) =>
          onChange({ season: event.target.value as Season | "" })
        }
      >
        <option value="">All seasons</option>
        {SEASONS.map((season) => (
          <option key={season} value={season}>
            {SEASON_LABEL[season]}
          </option>
        ))}
      </SelectField>
      <SelectField
        id="terms-status"
        label="Status"
        value={value.status}
        onChange={(event) =>
          onChange({ status: event.target.value as TermStatus | "" })
        }
      >
        <option value="">All statuses</option>
        {STATUSES.map((status) => (
          <option key={status} value={status}>
            {TERM_STATUS_LABEL[status]}
          </option>
        ))}
      </SelectField>
    </div>
  );
}
