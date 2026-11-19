import * as React from "react";

import { DataTable, type DataTableColumn } from "@/components/DataTable";
import { ListEmptyState } from "@/components/ListEmptyState";
import { ListPanel } from "@/components/ListPanel";
import { Pagination } from "@/components/Pagination";
import { ResourceContent } from "@/components/ResourceContent";
import { useApiResource } from "@/hooks/useApiResource";
import { DEFAULT_LIST_PAGE_SIZE } from "@/lib/pagination";

import { fetchExtraHoursRequests } from "../api";
import { SETTLEMENT_STATUS_LABEL } from "../labels";
import { formatEgp } from "../requestRules";
import type { ExtraHoursRequestRow } from "../types";
import { ExtraHoursRequestDialog } from "./ExtraHoursRequestDialog";

interface ColumnOptions {
  showStudent: boolean;
  canDecide: boolean;
  onDecided: () => void;
}

const studentColumn: DataTableColumn<ExtraHoursRequestRow> = {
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
};

/** The list's columns; the student column is left out on a single student's page. */
function requestColumns({
  showStudent,
  canDecide,
  onDecided,
}: ColumnOptions): readonly DataTableColumn<ExtraHoursRequestRow>[] {
  return [
    ...(showStudent ? [studentColumn] : []),
    {
      key: "decision",
      header: "Decision",
      isCardAside: true,
      cell: (request) => (
        <ExtraHoursRequestDialog
          request={request}
          canDecide={canDecide}
          onDecided={onDecided}
        />
      ),
    },
    {
      key: "courses",
      header: "Courses",
      isRowHeader: !showStudent,
      cell: ({ items, requestedHours }) => (
        <div className="min-w-0">
          <span className={showStudent ? undefined : "font-semibold"}>
            {items.map((item) => item.code).join(", ")}
          </span>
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
    {
      key: "details",
      header: "Details",
      isHeaderHidden: true,
      className: "text-right text-sm whitespace-nowrap",
      cell: (request) => (
        <ExtraHoursRequestDialog
          request={request}
          canDecide={canDecide}
          onDecided={onDecided}
          trigger={
            <>
              View details
              <span className="sr-only">
                {" "}
                for {request.student.fullName}&apos;s request
              </span>
            </>
          }
        />
      ),
    },
  ];
}

interface ExtraHoursRequestListProps {
  /** Every list filter, without page and limit. */
  filters: Record<string, string>;
  /** Shown when nothing matches, e.g. the search that found nothing. */
  emptyMessage: string;
  /** Hidden on one student's page, where every row is the same student. */
  showStudent?: boolean;
  /** Only the coordinator approves or rejects. */
  canDecide: boolean;
}

/**
 * One page of extra-hours requests for the given filters, newest first; a
 * request's decision opens its details (#84). Give it a `key` that changes
 * with the filters so a new filter starts at page 1.
 */
export function ExtraHoursRequestList({
  filters,
  emptyMessage,
  showStudent = true,
  canDecide,
}: ExtraHoursRequestListProps) {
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
            {canDecide
              ? "Select a request's decision to see its courses, cost and eligibility checks, and to approve or reject a pending one."
              : "Select a request's decision to see its courses, cost and eligibility checks."}
          </p>
          {requests.length === 0 ? (
            <ListEmptyState message={emptyMessage} />
          ) : (
            <DataTable
              caption="Extra-hours requests"
              columns={requestColumns({
                showStudent,
                canDecide,
                onDecided: resource.reload,
              })}
              rows={requests}
              getRowKey={(request) => request._id}
              minWidthClass={showStudent ? "min-w-[56rem]" : "min-w-[44rem]"}
            />
          )}
        </ListPanel>
      )}
    </ResourceContent>
  );
}
