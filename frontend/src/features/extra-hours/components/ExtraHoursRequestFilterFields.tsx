import { MultiSelectField } from "@/components/MultiSelectField";
import { Button } from "@/components/ui/button";
import type { ResourceState } from "@/hooks/useApiResource";

import {
  DECISION_LABEL,
  SETTLEMENT_OPTION_LABEL,
  SETTLEMENT_STATUS_LABEL,
} from "../labels";
import type { ExtraHoursRequestFilters } from "../requestFilters";

type AdvisorOption = { id: string; fullName: string; isRemoved: boolean };

interface AdvisorFilterProps {
  value: string[];
  onChange: (value: string[]) => void;
  state: ResourceState<readonly AdvisorOption[]>;
  onRetry: () => void;
}

/** The requesting-advisor dropdown, with loading and retry states. */
function AdvisorFilter({
  value,
  onChange,
  state,
  onRetry,
}: AdvisorFilterProps) {
  return (
    <div className="flex flex-col gap-2">
      <MultiSelectField
        id="filter-advisor"
        label="Requesting advisor"
        placeholder={
          state.status === "loading" ? "Loading advisors…" : "All advisors"
        }
        value={value}
        disabled={state.status !== "ready"}
        onChange={onChange}
      >
        {state.status === "ready" &&
          state.data.map((advisor) => (
            <option key={advisor.id} value={advisor.id}>
              {advisor.fullName}
              {advisor.isRemoved ? " (removed)" : ""}
            </option>
          ))}
      </MultiSelectField>
      {state.status === "error" && (
        <p className="flex flex-wrap items-center gap-2 text-sm text-destructive">
          Couldn&apos;t load the advisors.
          <Button size="sm" variant="outline" onClick={onRetry}>
            Try again
          </Button>
        </p>
      )}
    </div>
  );
}

interface ExtraHoursRequestFilterFieldsProps {
  values: ExtraHoursRequestFilters;
  onChange: (key: keyof ExtraHoursRequestFilters, value: string[]) => void;
  /**
   * Every advisor, removed ones too: their earlier requests stay listed.
   * Leave out to hide the advisor filter, e.g. on one student's page.
   */
  advisors?: {
    state: ResourceState<readonly AdvisorOption[]>;
    onRetry: () => void;
  };
}

/** #86: filter by requesting advisor, decision, settlement option and settlement status. */
export function ExtraHoursRequestFilterFields({
  values,
  onChange,
  advisors,
}: ExtraHoursRequestFilterFieldsProps) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {advisors && (
        <AdvisorFilter
          value={values.requestedBy}
          onChange={(value) => onChange("requestedBy", value)}
          state={advisors.state}
          onRetry={advisors.onRetry}
        />
      )}
      <MultiSelectField
        id="filter-decision"
        label="Decision"
        placeholder="Any decision"
        value={values.decision}
        onChange={(val) => onChange("decision", val)}
      >
        {Object.entries(DECISION_LABEL).map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </MultiSelectField>
      <MultiSelectField
        id="filter-settlement-option"
        label="Settlement option"
        placeholder="Any option"
        value={values.settlementOption}
        onChange={(val) => onChange("settlementOption", val)}
      >
        {Object.entries(SETTLEMENT_OPTION_LABEL).map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </MultiSelectField>
      <MultiSelectField
        id="filter-settlement-status"
        label="Settlement status"
        placeholder="Any status"
        value={values.settlementStatus}
        onChange={(val) => onChange("settlementStatus", val)}
      >
        {Object.entries(SETTLEMENT_STATUS_LABEL).map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </MultiSelectField>
    </div>
  );
}
