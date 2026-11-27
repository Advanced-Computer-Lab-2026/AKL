import * as React from "react";
import { useSearchParams } from "react-router";

import { PageHeader } from "@/components/PageHeader";
import { SearchFilterBar } from "@/components/SearchFilterBar";
import {
  getAdvisorOptions,
  type AdvisorOption,
} from "@/features/advisor-management";
import {
  ExtraHoursRequestFilterFields,
  ExtraHoursRequestList,
  NO_REQUEST_FILTERS,
  type ExtraHoursRequestFilters,
} from "@/features/extra-hours";
import { useApiResource } from "@/hooks/useApiResource";

const noAdvisorOptions = async (): Promise<AdvisorOption[]> => [];

/** #84–87: the coordinator's extra-hours requests, searchable by student ID and filterable. */
export function ExtraHoursRequestsPage({
  financeView = false,
}: {
  financeView?: boolean;
}) {
  const [searchParams] = useSearchParams();
  const [studentId, setStudentId] = React.useState(() =>
    (searchParams.get("studentId") ?? searchParams.get("q") ?? "").trim(),
  );
  const [values, setValues] = React.useState<ExtraHoursRequestFilters>(() => ({
    ...NO_REQUEST_FILTERS,
    decision: (searchParams.get("decision") ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
  }));
  const advisors = useApiResource<AdvisorOption[]>(
    financeView ? noAdvisorOptions : getAdvisorOptions,
  );

  // Only the filters in use go to the server.
  const filters: Record<string, string> = {};
  if (studentId) filters.studentId = studentId;
  if (values.requestedBy.length > 0)
    filters.requestedBy = values.requestedBy.join(",");
  if (values.decision.length > 0) filters.decision = values.decision.join(",");
  if (values.settlementOption.length > 0)
    filters.settlementOption = values.settlementOption.join(",");
  if (values.settlementStatus.length > 0)
    filters.settlementStatus = values.settlementStatus.join(",");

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
    <div className="flex min-h-0 flex-1 flex-col gap-6">
      {/* The Finance page has its own heading above this list. */}
      {!financeView && (
        <PageHeader
          title="Extra-hours Requests"
          description="Advisor requests for credit hours above a student's allowance."
        />
      )}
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
              advisors={
                financeView
                  ? undefined
                  : { state: advisors.state, onRetry: advisors.reload }
              }
            />
          ),
        }}
      />
      <ExtraHoursRequestList
        // New filters start again at the first page.
        key={JSON.stringify(filters)}
        filters={filters}
        search={filters.course}
        studentSearch={studentId}
        canDecide={!financeView}
        canReverse={financeView}
        emptyMessage={
          activeCount > 0
            ? "No requests match these filters."
            : "No extra-hours requests yet."
        }
      />
    </div>
  );
}
