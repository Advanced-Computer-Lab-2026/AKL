import * as React from "react";

import { Alert } from "@/components/Alert";
import { PageHeader } from "@/components/PageHeader";
import { SearchFilterBar } from "@/components/SearchFilterBar";
import { getAdvisorOptions } from "@/features/advisor-management";
import {
  ExtraHoursRequestFilterFields,
  ExtraHoursRequestList,
  NO_REQUEST_FILTERS,
  type ExtraHoursRequestFilters,
} from "@/features/extra-hours";
import { useApiResource } from "@/hooks/useApiResource";

/** A full GUC student ID, "64-12345": the server only matches whole IDs. */
const STUDENT_ID_PATTERN = /^\d{2}-\d{4,5}$/;

/** #84–87: the coordinator's extra-hours requests, searchable by student ID and filterable. */
export function ExtraHoursRequestsPage() {
  const [studentId, setStudentId] = React.useState("");
  const [values, setValues] =
    React.useState<ExtraHoursRequestFilters>(NO_REQUEST_FILTERS);
  const advisors = useApiResource(getAdvisorOptions);
  const isPartialId = studentId !== "" && !STUDENT_ID_PATTERN.test(studentId);

  // Only the filters in use go to the server.
  const filters: Record<string, string> = {};
  if (studentId) filters.studentId = studentId;
  if (values.requestedBy.length > 0) filters.requestedBy = values.requestedBy.join(",");
  if (values.decision.length > 0) filters.decision = values.decision.join(",");
  if (values.settlementOption.length > 0) filters.settlementOption = values.settlementOption.join(",");
  if (values.settlementStatus.length > 0) filters.settlementStatus = values.settlementStatus.join(",");

  const activeCount =
    values.requestedBy.length +
    values.decision.length +
    values.settlementOption.length +
    values.settlementStatus.length;

  const clear = () => {
    setStudentId("");
    setValues(NO_REQUEST_FILTERS);
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Extra-hours Requests"
        description="Advisor requests for credit hours above a student's allowance."
      />
      <SearchFilterBar
        searchValue={studentId}
        onSearch={setStudentId}
        debounceMs={300}
        maxLength={8}
        searchLabel="Search requests by student ID"
        placeholder="Student ID, e.g. 64-12345"
        filters={{
          activeCount,
          onClear: clear,
          panel: (
            <ExtraHoursRequestFilterFields
              values={values}
              onChange={(key, value) =>
                setValues((current) => ({ ...current, [key]: value }))
              }
              advisors={{ state: advisors.state, onRetry: advisors.reload }}
            />
          ),
        }}
      />
      {isPartialId ? (
        <Alert variant="info">
          Enter the full student ID, like 64-12345, to search.
        </Alert>
      ) : (
        <ExtraHoursRequestList
          // New filters start again at the first page.
          key={JSON.stringify(filters)}
          filters={filters}
          canDecide
          emptyMessage={
            activeCount > 0
              ? "No requests match these filters."
              : "No extra-hours requests yet."
          }
        />
      )}
    </div>
  );
}
