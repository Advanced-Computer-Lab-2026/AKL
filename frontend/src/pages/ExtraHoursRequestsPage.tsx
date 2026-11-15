import * as React from "react";

import { Alert } from "@/components/Alert";
import { DataTable, type DataTableColumn } from "@/components/DataTable";
import { ListEmptyState } from "@/components/ListEmptyState";
import { ListPanel } from "@/components/ListPanel";
import { PageHeader } from "@/components/PageHeader";
import { Pagination } from "@/components/Pagination";
import { ResourceContent } from "@/components/ResourceContent";
import { SearchFilterBar } from "@/components/SearchFilterBar";
import {
  ExtraHoursRequestDialog,
  fetchExtraHoursRequests,
  formatEgp,
  SETTLEMENT_STATUS_LABEL,
  type ExtraHoursRequestRow,
} from "@/features/extra-hours";
import { useApiResource } from "@/hooks/useApiResource";
import { DEFAULT_LIST_PAGE_SIZE } from "@/lib/pagination";

const COLUMNS: readonly DataTableColumn<ExtraHoursRequestRow>[] = [
  {
    key: "student",
    header: "Student",
    isRowHeader: true,
    cell: ({ student }) => (
      <div className="min-w-0">
        <span className="font-semibold">{student.fullName}</span>
        {student.studentProfile?.studentId && (
          <p className="text-sm text-muted-foreground tabular-nums">
            {student.studentProfile.studentId}
          </p>
        )}
      </div>
    ),
  },
  {
    key: "decision",
    header: "Decision",
    isCardAside: true,
    cell: (request) => <ExtraHoursRequestDialog request={request} />,
  },
  {
    key: "courses",
    header: "Courses",
    cell: ({ items, requestedHours }) => (
      <div className="min-w-0">
        <span>{items.map((item) => item.code).join(", ")}</span>
        <p className="text-sm text-muted-foreground tabular-nums">
          {requestedHours} h
        </p>
      </div>
    ),
  },
  {
    key: "cost",
    header: "Cost",
    className: "tabular-nums",
    cell: ({ amountCents }) => formatEgp(amountCents),
  },
  {
    key: "advisor",
    header: "Advisor",
    cell: ({ requestedBy }) => requestedBy?.fullName ?? "—",
  },
  {
    key: "settlement",
    header: "Settlement",
    cell: ({ settlementStatus }) => SETTLEMENT_STATUS_LABEL[settlementStatus],
  },
  {
    key: "submitted",
    header: "Submitted",
    cell: ({ createdAt }) =>
      new Date(createdAt).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
      }),
  },
];

/** A full GUC student ID, "64-12345": the server only matches whole IDs. */
const STUDENT_ID_PATTERN = /^\d{2}-\d{4,5}$/;

interface RequestListProps {
  /** Every list filter, without page and limit. */
  filters: Record<string, string>;
  /** Shown when nothing matches, e.g. the search that found nothing. */
  emptyMessage: string;
}

/** One page of requests for the given filters; a new filter starts at page 1. */
function RequestList({ filters, emptyMessage }: RequestListProps) {
  const [page, setPage] = React.useState(1);
  const [pageSize, setPageSize] = React.useState(DEFAULT_LIST_PAGE_SIZE);
  const query = new URLSearchParams({
    ...filters,
    page: String(page),
    limit: String(pageSize),
  }).toString();
  const resource = useApiResource(fetchExtraHoursRequests, query);

  return (
    <ResourceContent
      state={resource.state}
      onRetry={resource.reload}
      loadingLabel="Loading requests"
    >
      {({ items: requests, meta }) => (
        <ListPanel
          title="Extra-hours requests"
          isTitleVisible={false}
          description={`${meta.total} ${meta.total === 1 ? "request" : "requests"}`}
          footer={
            meta.total > 0 ? (
              <Pagination
                meta={meta}
                onPageChange={setPage}
                onPageSizeChange={(next) => {
                  setPageSize(next);
                  setPage(1);
                }}
              />
            ) : undefined
          }
        >
          <p className="px-5 pb-3 text-sm text-muted-foreground">
            Select a request&apos;s decision to see its courses, cost and
            eligibility checks.
          </p>
          {requests.length === 0 ? (
            <ListEmptyState message={emptyMessage} />
          ) : (
            <DataTable
              caption="Extra-hours requests"
              columns={COLUMNS}
              rows={requests}
              getRowKey={(request) => request._id}
              minWidthClass="min-w-[56rem]"
            />
          )}
        </ListPanel>
      )}
    </ResourceContent>
  );
}

/** #84–85: the coordinator's extra-hours requests, newest first, searchable by student ID. */
export function ExtraHoursRequestsPage() {
  const [studentId, setStudentId] = React.useState("");
  const isPartialId = studentId !== "" && !STUDENT_ID_PATTERN.test(studentId);
  const filters = studentId ? { studentId } : {};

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
      />
      {isPartialId ? (
        <Alert variant="info">
          Enter the full student ID, like 64-12345, to search.
        </Alert>
      ) : (
        <RequestList
          // A new search starts again at the first page.
          key={studentId}
          filters={filters}
          emptyMessage={
            studentId
              ? `No requests for student ${studentId}.`
              : "No extra-hours requests yet."
          }
        />
      )}
    </div>
  );
}
