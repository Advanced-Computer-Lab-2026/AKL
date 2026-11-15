import { SelectField } from "@/components/SelectField";
import { Button } from "@/components/ui/button";
import type { ResourceState } from "@/hooks/useApiResource";

import {
  DECISION_LABEL,
  SETTLEMENT_OPTION_LABEL,
  SETTLEMENT_STATUS_LABEL,
} from "../labels";

/** The list's filters; "" means any. */
export interface ExtraHoursRequestFilters {
  requestedBy: string;
  decision: string;
  settlementOption: string;
  settlementStatus: string;
}

export const NO_REQUEST_FILTERS: ExtraHoursRequestFilters = {
  requestedBy: "",
  decision: "",
  settlementOption: "",
  settlementStatus: "",
};

type AdvisorOption = { id: string; fullName: string; isRemoved: boolean };

interface ExtraHoursRequestFilterFieldsProps {
  values: ExtraHoursRequestFilters;
  onChange: (key: keyof ExtraHoursRequestFilters, value: string) => void;
  /** Every advisor, removed ones too: their earlier requests stay listed. */
  advisors: ResourceState<readonly AdvisorOption[]>;
  onRetryAdvisors: () => void;
}

/** #86: filter by requesting advisor, decision, settlement option and settlement status. */
export function ExtraHoursRequestFilterFields({
  values,
  onChange,
  advisors,
  onRetryAdvisors,
}: ExtraHoursRequestFilterFieldsProps) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="flex flex-col gap-2">
        <SelectField
          id="filter-advisor"
          label="Requesting advisor"
          value={values.requestedBy}
          disabled={advisors.status !== "ready"}
          onChange={(event) => onChange("requestedBy", event.target.value)}
        >
          <option value="">
            {advisors.status === "loading"
              ? "Loading advisors…"
              : "All advisors"}
          </option>
          {advisors.status === "ready" &&
            advisors.data.map((advisor) => (
              <option key={advisor.id} value={advisor.id}>
                {advisor.fullName}
                {advisor.isRemoved ? " (removed)" : ""}
              </option>
            ))}
        </SelectField>
        {advisors.status === "error" && (
          <p className="flex flex-wrap items-center gap-2 text-sm text-destructive">
            Couldn&apos;t load the advisors.
            <Button size="sm" variant="outline" onClick={onRetryAdvisors}>
              Try again
            </Button>
          </p>
        )}
      </div>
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
