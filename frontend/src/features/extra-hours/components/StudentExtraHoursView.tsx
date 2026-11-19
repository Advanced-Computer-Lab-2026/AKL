import * as React from "react";

import { FilterPopover } from "@/components/FilterPopover";

import {
  NO_REQUEST_FILTERS,
  type ExtraHoursRequestFilters,
} from "../requestFilters";
import { ExtraHoursRequestFilterFields } from "./ExtraHoursRequestFilterFields";
import { ExtraHoursRequestList } from "./ExtraHoursRequestList";

interface StudentExtraHoursViewProps {
  /** The student's GUC ID ("64-12345"), which the list filters by. */
  studentId: string;
  /** Only the coordinator approves or rejects. */
  canDecide: boolean;
  /** Shown beside the filters, e.g. the advisor's "Request extra hours". */
  action?: React.ReactNode;
}

/**
 * One advising student's extra-hours requests, as the "Extra hours" tab of
 * their page shows them to advisors and coordinators: the same table and
 * filters as the coordinator's list, without the student column.
 */
export function StudentExtraHoursView({
  studentId,
  canDecide,
  action,
}: StudentExtraHoursViewProps) {
  const [values, setValues] =
    React.useState<ExtraHoursRequestFilters>(NO_REQUEST_FILTERS);
  const chosen: Record<string, string> = {};
  if (values.requestedBy.length > 0) chosen.requestedBy = values.requestedBy.join(",");
  if (values.decision.length > 0) chosen.decision = values.decision.join(",");
  if (values.settlementOption.length > 0) chosen.settlementOption = values.settlementOption.join(",");
  if (values.settlementStatus.length > 0) chosen.settlementStatus = values.settlementStatus.join(",");

  const activeCount =
    values.requestedBy.length +
    values.decision.length +
    values.settlementOption.length +
    values.settlementStatus.length;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-end gap-2">
        {action}
        <FilterPopover
          activeCount={activeCount}
          onClear={() => setValues(NO_REQUEST_FILTERS)}
        >
          <ExtraHoursRequestFilterFields
            values={values}
            onChange={(key, value) =>
              setValues((current) => ({ ...current, [key]: value }))
            }
          />
        </FilterPopover>
      </div>
      <ExtraHoursRequestList
        // New filters start again at the first page.
        key={JSON.stringify(chosen)}
        filters={{ ...chosen, studentId }}
        showStudent={false}
        canDecide={canDecide}
        emptyMessage={
          activeCount > 0
            ? "No requests match these filters."
            : "No extra-hours requests for this student yet."
        }
      />
    </div>
  );
}
