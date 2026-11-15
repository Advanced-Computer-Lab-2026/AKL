import { SelectField } from "@/components/SelectField";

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

interface ExtraHoursRequestFilterFieldsProps {
  values: ExtraHoursRequestFilters;
  onChange: (key: keyof ExtraHoursRequestFilters, value: string) => void;
  /** Every advisor, removed ones too: their earlier requests stay listed. */
  advisors: readonly { id: string; fullName: string; isRemoved: boolean }[];
}

/** #86: filter by requesting advisor, decision, settlement option and settlement status. */
export function ExtraHoursRequestFilterFields({
  values,
  onChange,
  advisors,
}: ExtraHoursRequestFilterFieldsProps) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <SelectField
        id="filter-advisor"
        label="Requesting advisor"
        value={values.requestedBy}
        onChange={(event) => onChange("requestedBy", event.target.value)}
      >
        <option value="">All advisors</option>
        {advisors.map((advisor) => (
          <option key={advisor.id} value={advisor.id}>
            {advisor.fullName}
            {advisor.isRemoved ? " (removed)" : ""}
          </option>
        ))}
      </SelectField>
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
