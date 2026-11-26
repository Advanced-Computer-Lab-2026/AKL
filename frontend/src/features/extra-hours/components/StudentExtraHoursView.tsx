import * as React from "react";

import { SearchFilterBar } from "@/components/SearchFilterBar";
import { useApiResource } from "@/hooks/useApiResource";

import { fetchExtraHoursRequests } from "../api";
import {
  NO_REQUEST_FILTERS,
  type ExtraHoursRequestFilters,
} from "../requestFilters";
import { ExtraHoursRequestFilterFields } from "./ExtraHoursRequestFilterFields";
import { ExtraHoursRequestList } from "./ExtraHoursRequestList";

interface StudentExtraHoursViewProps {
  /** The student's record id, which the list filters by. */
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
  const [course, setCourse] = React.useState("");
  const [values, setValues] =
    React.useState<ExtraHoursRequestFilters>(NO_REQUEST_FILTERS);
  const chosen: Record<string, string> = {};
  if (values.requestedBy.length > 0)
    chosen.requestedBy = values.requestedBy.join(",");
  if (values.decision.length > 0) chosen.decision = values.decision.join(",");
  if (values.settlementOption.length > 0)
    chosen.settlementOption = values.settlementOption.join(",");
  if (values.settlementStatus.length > 0)
    chosen.settlementStatus = values.settlementStatus.join(",");

  if (course) chosen.course = course;

  const activeCount =
    values.requestedBy.length +
    values.decision.length +
    values.settlementOption.length +
    values.settlementStatus.length +
    (course ? 1 : 0);

  // Whether the student has any request at all, before any search or filter.
  const all = useApiResource(
    fetchExtraHoursRequests,
    `student=${encodeURIComponent(studentId)}&limit=1`,
  );
  const hasRequests =
    all.state.status === "ready" && all.state.data.meta.total > 0;

  return (
    <div className="flex flex-col gap-4">
      {/* Nothing to search or filter until the student has a request. */}
      {hasRequests ? (
        // The action sits after the filter, the same height as it.
        <div className="flex flex-wrap items-stretch gap-2">
          <div className="min-w-0 flex-1">
            <SearchFilterBar
              searchValue={course}
              onSearch={setCourse}
              debounceMs={300}
              maxLength={100}
              searchLabel="Search requests by course"
              placeholder="Course code or name, e.g. CSEN 501 or Data Base"
              filters={{
                activeCount,
                onClear: () => {
                  setCourse("");
                  setValues(NO_REQUEST_FILTERS);
                },
                panel: (
                  <ExtraHoursRequestFilterFields
                    values={values}
                    onChange={(key, value) =>
                      setValues((current) => ({ ...current, [key]: value }))
                    }
                  />
                ),
              }}
            />
          </div>
          {action}
        </div>
      ) : (
        action && <div className="flex justify-end">{action}</div>
      )}
      <ExtraHoursRequestList
        // New filters start again at the first page.
        key={JSON.stringify(chosen)}
        filters={{ ...chosen, student: studentId }}
        search={course}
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
