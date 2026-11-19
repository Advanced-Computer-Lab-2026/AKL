import { MultiSelectField } from "@/components/MultiSelectField";
import { Tooltip } from "@/components/Tooltip";

import type { AdvisingFilterOptions, AdvisingFilterValues } from "../api";
import { formatEnumLabel, formatMajor, formatWorkflowStatus } from "../labels";

type DropdownField = Exclude<keyof AdvisingFilterValues, "search">;

interface AdvisingFilterFieldsProps {
  values: AdvisingFilterValues;
  /** Dropdown contents from the server; null until the first load finishes. */
  options: AdvisingFilterOptions | null;
  onChange: (field: DropdownField, value: string[]) => void;
}

const PENDING_REQUEST_REASON =
  "Available once students can submit requests (a later release).";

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

  const advisorOptions = [
    ...(me ? [{ value: "me", label: `Me (${me.fullName})` }] : []),
    ...others.map((a) => ({
      value: a.id,
      label: a.fullName + (a.isRemoved ? " (removed)" : ""),
    })),
    { value: "unassigned", label: "Unassigned" },
  ];

  return (
    <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">
      <MultiSelectField
        id="filter-advisor"
        label="Advisor"
        value={values.advisor}
        placeholder="All advisors"
        options={advisorOptions}
        onChange={(value) => onChange("advisor", value)}
      />

      <MultiSelectField
        id="filter-major"
        label="Major"
        value={values.major}
        placeholder="All majors"
        options={(options?.majors ?? []).map((major) => ({
          value: major,
          label: formatMajor(major),
        }))}
        onChange={(value) => onChange("major", value)}
      />

      <MultiSelectField
        id="filter-reason"
        label="Advising reason"
        value={values.advisingReason}
        placeholder="All reasons"
        options={(options?.advisingReasons ?? []).map((reason) => ({
          value: reason,
          label: formatEnumLabel(reason),
        }))}
        onChange={(value) => onChange("advisingReason", value)}
      />

      <MultiSelectField
        id="filter-status"
        label="Schedule status"
        value={values.scheduleStatus}
        placeholder="All statuses"
        options={(options?.scheduleStatuses ?? []).map((status) => ({
          value: status,
          label: formatWorkflowStatus(status),
        }))}
        onChange={(value) => onChange("scheduleStatus", value)}
      />

      <div className="flex flex-col gap-1">
        <Tooltip
          content={hasRequestTypes ? null : PENDING_REQUEST_REASON}
          className={hasRequestTypes ? undefined : "cursor-not-allowed"}
        >
          <MultiSelectField
            id="filter-request"
            label="Pending request"
            value={values.pendingRequestType}
            placeholder="Any request type"
            disabled={!hasRequestTypes}
            options={(options?.pendingRequestTypes ?? []).map((type) => ({
              value: type,
              label: formatEnumLabel(type),
            }))}
            onChange={(value) => onChange("pendingRequestType", value)}
          />
        </Tooltip>
        {options && !hasRequestTypes && (
          <p className="text-xs text-muted-foreground">No request types yet.</p>
        )}
      </div>
    </div>
  );
}
