import * as React from "react";

import { DataTable, type DataTableColumn } from "@/components/DataTable";
import { ListEmptyState } from "@/components/ListEmptyState";
import { ListPanel } from "@/components/ListPanel";
import { PageHeader } from "@/components/PageHeader";
import { Pagination } from "@/components/Pagination";
import { ResourceContent } from "@/components/ResourceContent";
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

/** #84: the coordinator's list of every extra-hours request, newest first. */
export function ExtraHoursRequestsPage() {
  const [page, setPage] = React.useState(1);
  const [pageSize, setPageSize] = React.useState(DEFAULT_LIST_PAGE_SIZE);
  const query = new URLSearchParams({
    page: String(page),
    limit: String(pageSize),
  }).toString();
  const resource = useApiResource(fetchExtraHoursRequests, query);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Extra-hours Requests"
        description="Advisor requests for credit hours above a student's allowance."
      />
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
              <ListEmptyState message="No extra-hours requests yet." />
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
    </div>
  );
}
