import { SelectField } from "@/components/SelectField";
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
  value: string;
  onChange: (value: string) => void;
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
      <SelectField
        id="filter-advisor"
        label="Requesting advisor"
        value={value}
        disabled={state.status !== "ready"}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">
          {state.status === "loading" ? "Loading advisors…" : "All advisors"}
        </option>
        {state.status === "ready" &&
          state.data.map((advisor) => (
            <option key={advisor.id} value={advisor.id}>
              {advisor.fullName}
              {advisor.isRemoved ? " (removed)" : ""}
            </option>
          ))}
      </SelectField>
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
  onChange: (key: keyof ExtraHoursRequestFilters, value: string) => void;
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
      <SelectField
        id="filter-decision"
        label="Decision"
        value={values.decision}
        onChange={(event) => onChange("decision", event.target.value)}
      >
        <option value="">Any decision</option>
        {Object.entries(DECISION_LABEL).map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </SelectField>
      <SelectField
        id="filter-settlement-option"
        label="Settlement option"
        value={values.settlementOption}
        onChange={(event) => onChange("settlementOption", event.target.value)}
      >
        <option value="">Any option</option>
        {Object.entries(SETTLEMENT_OPTION_LABEL).map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </SelectField>
      <SelectField
        id="filter-settlement-status"
        label="Settlement status"
        value={values.settlementStatus}
        onChange={(event) => onChange("settlementStatus", event.target.value)}
      >
        <option value="">Any status</option>
        {Object.entries(SETTLEMENT_STATUS_LABEL).map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </SelectField>
    </div>
  );
}
