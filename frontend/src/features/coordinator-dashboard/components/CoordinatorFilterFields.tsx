import * as React from "react";
import { MultiSelectField } from "@/components/MultiSelectField";
import type {
  AdvisorBreakdownItem,
  BlockingParty,
  PendingRequestType,
  PendingWorkFilters,
  StudentType,
} from "../types";
import { REQUEST_TYPE_LABELS } from "../labels";

interface CoordinatorFilterFieldsProps {
  filters: PendingWorkFilters;
  advisors?: AdvisorBreakdownItem[];
  onChange: (changes: Partial<PendingWorkFilters>) => void;
}

const STUDENT_TYPE_OPTIONS = [
  { value: "NORMAL", label: "Normal" },
  { value: "ADVISING", label: "Advising" },
];

const BLOCKING_PARTY_OPTIONS = [
  { value: "COORDINATOR", label: "Coordinator" },
  { value: "ADVISOR", label: "Advisor" },
  { value: "STUDENT", label: "Student" },
  { value: "FINANCE", label: "Finance" },
  { value: "SYSTEM", label: "System" },
  { value: "NONE", label: "None" },
];

const WORKFLOW_STATUS_OPTIONS = [
  { value: "SWAP_REQUEST_OPEN", label: "Swap Request Open" },
  { value: "SWAP_COMPLETED", label: "Swap Completed" },
  { value: "SCHEDULE_ASSIGNED", label: "Schedule Assigned" },
  { value: "NO_SCHEDULE", label: "No Schedule" },
  { value: "SWAP_WITHDRAWN", label: "Swap Withdrawn" },
  { value: "SWAP_EXPIRED", label: "Swap Expired" },
  { value: "DRAFT", label: "Draft" },
  { value: "SUBMITTED", label: "Submitted" },
  { value: "PENDING_ADVISOR_REVIEW", label: "Pending Advisor Review" },
  { value: "ADVISOR_APPROVED", label: "Advisor Approved" },
  { value: "SETTLEMENT_PENDING", label: "Settlement Pending" },
  { value: "PROCESSED", label: "Processed" },
];

const REQUEST_TYPE_OPTIONS = Object.entries(REQUEST_TYPE_LABELS).map(
  ([value, label]) => ({
    value,
    label,
  }),
);

export function CoordinatorFilterFields({
  filters,
  advisors = [],
  onChange,
}: CoordinatorFilterFieldsProps) {
  const advisorOptions = React.useMemo(() => {
    const list = (advisors ?? []).map((a) => ({
      value: a.advisorId,
      label: a.isRemoved ? `${a.fullName} (removed)` : a.fullName,
    }));
    return list;
  }, [advisors]);

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">
        <MultiSelectField
          id="coordinator-filter-student-type"
          label="Student Type"
          placeholder="All student types"
          value={filters.studentType ?? []}
          options={STUDENT_TYPE_OPTIONS}
          onChange={(values) =>
            onChange({ studentType: values as StudentType[] })
          }
        />

        <MultiSelectField
          id="coordinator-filter-blocking-by"
          label="Blocked By"
          placeholder="All blocking parties"
          value={filters.blockingBy ?? []}
          options={BLOCKING_PARTY_OPTIONS}
          onChange={(values) =>
            onChange({ blockingBy: values as BlockingParty[] })
          }
        />

        <MultiSelectField
          id="coordinator-filter-workflow-status"
          label="Workflow Status"
          placeholder="All workflow statuses"
          value={filters.workflowStatus ?? []}
          options={WORKFLOW_STATUS_OPTIONS}
          onChange={(values) => onChange({ workflowStatus: values })}
        />

        <MultiSelectField
          id="coordinator-filter-request-type"
          label="Request Type"
          placeholder="All request types"
          value={filters.requestType ?? []}
          options={REQUEST_TYPE_OPTIONS}
          onChange={(values) =>
            onChange({ requestType: values as PendingRequestType[] })
          }
        />

        <MultiSelectField
          id="coordinator-filter-advisor"
          label="Assigned Advisor"
          placeholder="All advisors"
          value={filters.advisorId ?? []}
          options={advisorOptions}
          onChange={(values) => onChange({ advisorId: values })}
        />
      </div>

      <div className="flex items-center gap-2 border-t border-border/60 pt-3">
        <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold select-none">
          <input
            type="checkbox"
            checked={Boolean(filters.onlyPendingWork)}
            onChange={(e) => onChange({ onlyPendingWork: e.target.checked })}
            className="size-4 rounded border-input text-primary focus:ring-ring"
          />
          Only show pending work requiring action
        </label>
      </div>
    </div>
  );
}
