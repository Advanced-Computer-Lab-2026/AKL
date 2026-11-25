import * as React from "react";

import { DataTable, type DataTableColumn } from "@/components/DataTable";
import { ListEmptyState } from "@/components/ListEmptyState";
import { ListPanel } from "@/components/ListPanel";
import { Pagination } from "@/components/Pagination";
import { ResourceContent } from "@/components/ResourceContent";
import { StatusPill } from "@/components/StatusPill";
import { useApiResource } from "@/hooks/useApiResource";
import { formatDate } from "@/lib/dateTime";
import { DEFAULT_LIST_PAGE_SIZE } from "@/lib/pagination";

import { fetchExtraHoursRequests } from "../api";
import {
  DECISION_LABEL,
  DECISION_TONE,
  SETTLEMENT_STATUS_LABEL,
} from "../labels";
import { formatEgp } from "../requestRules";
import type { ExtraHoursRequestRow } from "../types";
import { ExtraHoursRequestDialog } from "./ExtraHoursRequestDialog";

interface ColumnOptions {
  showStudent: boolean;
  canDecide: boolean;
  canReverse: boolean;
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
  canReverse,
  onDecided,
}: ColumnOptions): readonly DataTableColumn<ExtraHoursRequestRow>[] {
  return [
    ...(showStudent ? [studentColumn] : []),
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
      key: "decision",
      header: "Decision",
      isCardAside: true,
      cell: ({ decision }) => (
        <StatusPill tone={DECISION_TONE[decision]}>
          {DECISION_LABEL[decision]}
        </StatusPill>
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
        formatDate(createdAt),
    },
    {
      key: "details",
      header: "Actions",
      isHeaderHidden: true,
      className: "text-right text-sm whitespace-nowrap",
      cell: (request) => {
        const actionLabel =
          canReverse &&
          request.decision === "CANCELLED" &&
          request.settlementStatus === "PAID"
            ? "Refund to wallet"
            : canReverse &&
                request.decision === "CANCELLED" &&
                request.settlementStatus === "DEFERRED"
              ? "Cancel deferred charge"
              : canDecide && request.decision === "APPROVED"
                ? "Cancel request"
                : null;

        return (
          <div className="flex items-center justify-end gap-4">
            <ExtraHoursRequestDialog
              request={request}
              canDecide={canDecide}
              canReverse={canReverse}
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
            {actionLabel && (
              <ExtraHoursRequestDialog
                request={request}
                canDecide={canDecide}
                canReverse={canReverse}
                onDecided={onDecided}
                trigger={
                  <>
                    {actionLabel}
                    <span className="sr-only">
                      {" "}
                      for {request.student.fullName}&apos;s request
                    </span>
                  </>
                }
              />
            )}
          </div>
        );
      },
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
  /** Finance roles can reverse charges on already-cancelled requests. */
  canReverse?: boolean;
}

/**
 * One page of extra-hours requests for the given filters, newest first; a
 * request's details open from its action links (#84). Give it a `key` that
 * changes with the filters so a new filter starts at page 1.
 */
export function ExtraHoursRequestList({
  filters,
  emptyMessage,
  showStudent = true,
  canDecide,
  canReverse = false,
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
          {requests.length === 0 ? (
            <ListEmptyState message={emptyMessage} />
          ) : (
            <DataTable
              caption="Extra-hours requests"
              columns={requestColumns({
                showStudent,
                canDecide,
                canReverse,
                onDecided: resource.reload,
              })}
              rows={requests}
              getRowKey={(request) => request._id}
              minWidthClass={showStudent ? "min-w-[60rem]" : "min-w-[48rem]"}
            />
          )}
        </ListPanel>
      )}
    </ResourceContent>
  );
}
