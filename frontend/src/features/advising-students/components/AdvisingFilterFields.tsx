import { SelectField } from "@/components/SelectField";
import { Tooltip } from "@/components/Tooltip";

import type { AdvisingFilterOptions, AdvisingFilterValues } from "../api";
import { formatEnumLabel, formatMajor, formatWorkflowStatus } from "../labels";

type DropdownField = Exclude<keyof AdvisingFilterValues, "search">;

interface AdvisingFilterFieldsProps {
  values: AdvisingFilterValues;
  /** Dropdown contents from the server; null until the first load finishes. */
  options: AdvisingFilterOptions | null;
  onChange: (field: DropdownField, value: string) => void;
}

const PENDING_REQUEST_REASON =
  "Available once students can submit requests (a later release).";

function Filter({
  id,
  label,
  value,
  onChange,
  allLabel,
  disabled = false,
  children,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  allLabel: string;
  disabled?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <SelectField
      id={id}
      label={label}
      value={value}
      disabled={disabled}
      onChange={(event) => onChange(event.target.value)}
    >
      <option value="">{allLabel}</option>
      {children}
    </SelectField>
  );
}

/** The advising list's filter dropdowns, shown in the shared filter panel. */
export function AdvisingFilterFields({
  values,
  options,
  onChange,
}: AdvisingFilterFieldsProps) {
  const advisors = options?.advisors ?? [];
  const me = advisors.find((advisor) => advisor.isMe);
  const others = advisors.filter((advisor) => !advisor.isMe);
  const hasRequestTypes = (options?.pendingRequestTypes.length ?? 0) > 0;

  return (
    <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">
      <Filter
        id="filter-advisor"
        label="Advisor"
        value={values.advisor}
        allLabel="All advisors"
        onChange={(value) => onChange("advisor", value)}
      >
        {me && <option value="me">Me ({me.fullName})</option>}
        {others.map((advisor) => (
          <option key={advisor.id} value={advisor.id}>
            {advisor.fullName}
            {advisor.isRemoved ? " (removed)" : ""}
          </option>
        ))}
        <option value="unassigned">Unassigned</option>
      </Filter>

      <Filter
        id="filter-major"
        label="Major"
        value={values.major}
        allLabel="All majors"
        onChange={(value) => onChange("major", value)}
      >
        {options?.majors.map((major) => (
          <option key={major} value={major}>
            {formatMajor(major)}
          </option>
        ))}
      </Filter>

      <Filter
        id="filter-reason"
        label="Advising reason"
        value={values.advisingReason}
        allLabel="All reasons"
        onChange={(value) => onChange("advisingReason", value)}
      >
        {options?.advisingReasons.map((reason) => (
          <option key={reason} value={reason}>
            {formatEnumLabel(reason)}
          </option>
        ))}
      </Filter>

      <Filter
        id="filter-status"
        label="Schedule status"
        value={values.scheduleStatus}
        allLabel="All statuses"
        onChange={(value) => onChange("scheduleStatus", value)}
      >
        {options?.scheduleStatuses.map((status) => (
          <option key={status} value={status}>
            {formatWorkflowStatus(status)}
          </option>
        ))}
      </Filter>

      <div className="flex flex-col gap-1">
        <Tooltip
          content={hasRequestTypes ? null : PENDING_REQUEST_REASON}
          className={hasRequestTypes ? undefined : "cursor-not-allowed"}
        >
          <Filter
            id="filter-request"
            label="Pending request"
            value={values.pendingRequestType}
            allLabel="Any request type"
            disabled={!hasRequestTypes}
            onChange={(value) => onChange("pendingRequestType", value)}
          >
            {options?.pendingRequestTypes.map((type) => (
              <option key={type} value={type}>
                {formatEnumLabel(type)}
              </option>
            ))}
          </Filter>
        </Tooltip>
        {options && !hasRequestTypes && (
          <p className="text-xs text-muted-foreground">No request types yet.</p>
        )}
      </div>
    </div>
  );
}
