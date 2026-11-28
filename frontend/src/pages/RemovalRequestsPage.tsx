import { Inbox } from "lucide-react";
import * as React from "react";
import { useLocation, useSearchParams } from "react-router";

import { PageHeader } from "@/components/PageHeader";
import { Pagination } from "@/components/Pagination";
import { DataTable, type DataTableColumn } from "@/components/DataTable";
import { Highlight } from "@/components/Highlight";
import { DateField } from "@/components/DateField";
import { ListEmptyState } from "@/components/ListEmptyState";
import { ListPanel } from "@/components/ListPanel";
import { ResourceContent } from "@/components/ResourceContent";
import { SearchFilterBar } from "@/components/SearchFilterBar";
import { MultiSelectField } from "@/components/MultiSelectField";
import { useApiResource } from "@/hooks/useApiResource";
import {
  fetchRemovalRequests,
  REMOVAL_REASON_LABEL,
  RemovalStatusDialog,
  RemovalStatusPill,
} from "@/features/academic-history";
import type { RemovalRequestRow } from "@/features/academic-history";
import { getAdvisorOptions } from "@/features/advisor-management";
import { DEFAULT_LIST_PAGE_SIZE } from "@/lib/pagination";
import { formatDate } from "@/lib/dateTime";

/** Coordinator: search, filter and decide this term's mandatory-course removal requests. */
export function RemovalRequestsPage() {
  const [searchParams] = useSearchParams();
  // Set only by a "Review request" link; arriving from the sidebar has none.
  const from = (useLocation().state as { from?: string } | null)?.from;
  const [filters, setFilters] = React.useState(() => ({
    q: (searchParams.get("q") ?? "").trim(),
    advisor: (searchParams.get("advisor") ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
    status: (searchParams.get("status") ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
    date: (searchParams.get("date") ?? "").trim(),
  }));
  const [page, setPage] = React.useState(1);
  const [pageSize, setPageSize] = React.useState(DEFAULT_LIST_PAGE_SIZE);
  const { q, advisor, status, date } = filters;
  // Any filter change goes back to the first page.
  const setFilter =
    <K extends keyof typeof filters>(key: K) =>
    (value: (typeof filters)[K]) => {
      setFilters((current) => ({ ...current, [key]: value }));
      setPage(1);
    };
  const setQ = React.useCallback((value: string) => {
    setFilters((current) => ({ ...current, q: value }));
    setPage(1);
  }, []);

  // The chosen day, from midnight to midnight in the coordinator's time zone.
  const day = date
    ? {
        from: new Date(`${date}T00:00:00`).toISOString(),
        to: new Date(`${date}T23:59:59.999`).toISOString(),
      }
    : {};
  const query = new URLSearchParams(
    Object.entries({
      q,
      advisor: advisor.join(","),
      status: status.join(","),
      ...day,
      page: String(page),
      limit: String(pageSize),
    }).filter(([, v]) => v),
  ).toString();
  const resource = useApiResource(fetchRemovalRequests, `?${query}`);
  const advisors = useApiResource(getAdvisorOptions);
  const activeCount = advisor.length + status.length + (date ? 1 : 0);

  const columns: readonly DataTableColumn<RemovalRequestRow>[] = [
    {
      key: "student",
      header: "Student",
      isRowHeader: true,
      cell: (request) => (
        <div className="min-w-0">
          <RemovalStatusDialog request={request} onDecided={resource.reload}>
            <Highlight text={request.student.fullName} search={q} />
          </RemovalStatusDialog>
          {request.student.studentId && (
            <p className="text-sm text-muted-foreground tabular-nums">
              <Highlight text={request.student.studentId} search={q} />
            </p>
          )}
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      isCardAside: true,
      cell: (request) => <RemovalStatusPill status={request.status} />,
    },
    {
      key: "course",
      header: "Course",
      cell: (request) => <Highlight text={request.course.code} search={q} />,
    },
    {
      key: "reason",
      header: "Reason",
      cell: (request) => REMOVAL_REASON_LABEL[request.reason],
    },
    {
      key: "advisor",
      header: "Advisor",
      cell: (request) =>
        request.requestedBy ? (
          <div className="min-w-0">
            <Highlight text={request.requestedBy.fullName} search={q} />
            <p className="text-sm text-muted-foreground">
              <Highlight text={request.requestedBy.email} search={q} />
            </p>
          </div>
        ) : (
          "—"
        ),
    },
    {
      key: "submitted",
      header: "Submitted",
      cell: (request) => formatDate(request.createdAt),
    },
  ];

  const clear = () => {
    setFilters({ q: "", advisor: [], status: [], date: "" });
    setPage(1);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-6">
      <PageHeader
        title="Removal Requests"
        description="Advisor requests to remove a mandatory course this term."
        backHref={from}
        backLabel="Back to mandatory courses"
      />
      <SearchFilterBar
        searchValue={q}
        onSearch={setQ}
        debounceMs={300}
        searchLabel="Search removal requests"
        placeholder="Student name or ID, course code, or advisor name or email"
        filters={{
          activeCount,
          onClear: clear,
          panel: (
            <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">
              <MultiSelectField
                id="filter-advisor"
                label="Advisor"
                placeholder={
                  advisors.state.status === "loading"
                    ? "Loading advisors…"
                    : "All advisors"
                }
                value={advisor}
                disabled={advisors.state.status !== "ready"}
                onChange={setFilter("advisor")}
              >
                {advisors.state.status === "ready" &&
                  advisors.state.data.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.fullName}
                    </option>
                  ))}
              </MultiSelectField>
              <MultiSelectField
                id="filter-status"
                label="Status"
                placeholder="Any status"
                value={status}
                onChange={setFilter("status")}
              >
                <option value="PENDING">Pending</option>
                <option value="APPROVED">Approved</option>
                <option value="REJECTED">Rejected</option>
              </MultiSelectField>
              <DateField
                id="filter-date"
                label="Submission date"
                value={date}
                onChange={setFilter("date")}
              />
            </div>
          ),
        }}
      />
      <ResourceContent
        state={resource.state}
        onRetry={resource.reload}
        loadingLabel="Loading requests"
      >
        {({ items: requests, meta }) => (
          <ListPanel
            title="Removal requests"
            isTitleVisible={false}
            className={requests.length === 0 ? "flex-1" : undefined}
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
              <ListEmptyState
                size="page"
                icon={Inbox}
                message="No removal requests match."
              />
            ) : (
              <DataTable
                caption="Mandatory-course removal requests"
                columns={columns}
                rows={requests}
                getRowKey={(request) => request.id}
                minWidthClass="min-w-[48rem]"
              />
            )}
          </ListPanel>
        )}
      </ResourceContent>
    </div>
  );
}
