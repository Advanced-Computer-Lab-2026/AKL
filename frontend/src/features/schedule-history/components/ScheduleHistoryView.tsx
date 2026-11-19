import * as React from "react";

import { DataTable, type DataTableColumn } from "@/components/DataTable";
import { DateRangeField } from "@/components/DateRangeField";
import { ListEmptyState } from "@/components/ListEmptyState";
import { ListPanel } from "@/components/ListPanel";
import { PageHeader } from "@/components/PageHeader";
import { Pagination } from "@/components/Pagination";
import { ResourceContent } from "@/components/ResourceContent";
import { SearchFilterBar } from "@/components/SearchFilterBar";
import { MultiSelectField } from "@/components/MultiSelectField";
import { useApiResource } from "@/hooks/useApiResource";
import { DEFAULT_LIST_PAGE_SIZE } from "@/lib/pagination";
import { formatFullDateTime } from "@/lib/relativeTime";

import { fetchScheduleHistory, type ScheduleHistoryRow } from "../api";

interface ScheduleHistoryViewProps {
  studentId?: string;
}

export function ScheduleHistoryView({
  studentId,
}: ScheduleHistoryViewProps) {
  const [filters, setFilters] = React.useState({
    q: "",
    action: [] as string[],
    from: "",
    to: "",
  });
  const [page, setPage] = React.useState(1);
  const [pageSize, setPageSize] = React.useState(DEFAULT_LIST_PAGE_SIZE);
  const params = new URLSearchParams(
    Object.entries({
      q: filters.q,
      action: filters.action.join(","),
      from: filters.from,
      to: filters.to,
      page: String(page),
      limit: String(pageSize),
    }).filter(([, value]) => value),
  );
  if (studentId) params.set("studentId", studentId);
  const resource = useApiResource(fetchScheduleHistory, `?${params}`);
  const setSearch = React.useCallback((q: string) => {
    setFilters((current) => ({ ...current, q }));
    setPage(1);
  }, []);
  const clearFilters = () => {
    setFilters({ q: "", action: [], from: "", to: "" });
    setPage(1);
  };
  const activeFilterCount =
    Number(Boolean(filters.q)) +
    filters.action.length +
    Number(Boolean(filters.from || filters.to));

  const studentColumn: DataTableColumn<ScheduleHistoryRow> = {
    key: "student",
    header: "Student",
    isRowHeader: true,
    cell: (row) => (
      <div className="min-w-0">
        <span className="font-semibold">{row.student.fullName}</span>
        <p className="text-sm text-muted-foreground tabular-nums">
          {row.student.studentId ?? "—"}
        </p>
      </div>
    ),
  };
  const columns: readonly DataTableColumn<ScheduleHistoryRow>[] = [
    ...(studentId ? [] : [studentColumn]),
    {
      key: "action",
      header: "Action",
      cell: (row) => (row.action === "PROCESSED" ? "Processed" : "Reopened"),
    },
    {
      key: "version",
      header: "Schedule version",
      cell: (row) => `Version ${row.scheduleVersion}`,
    },
    {
      key: "staff",
      header: "Staff member",
      cell: (row) => (
        <div className="min-w-0">
          <span className="font-medium">{row.staff.fullName}</span>
          <p className="break-all text-sm text-muted-foreground">
            {row.staff.email}
          </p>
        </div>
      ),
    },
    {
      key: "date",
      header: "Date and time",
      cell: (row) => (
        <time dateTime={row.createdAt}>
          {formatFullDateTime(row.createdAt)}
        </time>
      ),
    },
    {
      key: "reason",
      header: "Reopening reason",
      cell: (row) => row.reason ?? "—",
    },
  ];

  return (
    <div className="flex flex-col gap-5">
      {!studentId && (
        <PageHeader
          title="Schedule History"
          description="Automatically recorded processing and reopening actions for advising students."
        />
      )}
      <SearchFilterBar
        searchValue={filters.q}
        onSearch={setSearch}
        debounceMs={300}
        maxLength={100}
        searchLabel="Search schedule history"
        placeholder="Student ID, staff name or GUC email"
        filters={{
          activeCount: activeFilterCount,
          onClear: clearFilters,
          panel: (
            <div className="grid gap-4 sm:grid-cols-2">
              <MultiSelectField
                id="schedule-history-action"
                label="Action"
                placeholder="All actions"
                value={filters.action}
                onChange={(next) => {
                  setFilters((current) => ({
                    ...current,
                    action: next,
                  }));
                  setPage(1);
                }}
              >
                <option value="PROCESSED">Processed</option>
                <option value="REOPENED">Reopened</option>
              </MultiSelectField>
              <DateRangeField
                id="schedule-history-date-range"
                label="Date range"
                from={filters.from}
                to={filters.to}
                onChange={({ from, to }) => {
                  setFilters((current) => ({ ...current, from, to }));
                  setPage(1);
                }}
              />
            </div>
          ),
        }}
      />
      <ResourceContent
        state={resource.state}
        onRetry={resource.reload}
        loadingLabel="Loading schedule history"
      >
        {({ items, meta }) => (
          <ListPanel
            title="Schedule history"
            isTitleVisible={Boolean(studentId)}
            description={`${meta.total} ${meta.total === 1 ? "action" : "actions"}`}
            footer={
              meta.total > 0 ? (
                <Pagination
                  meta={meta}
                  onPageChange={setPage}
                  onPageSizeChange={(nextPageSize) => {
                    setPageSize(nextPageSize);
                    setPage(1);
                  }}
                />
              ) : undefined
            }
          >
            {items.length === 0 ? (
              <ListEmptyState message="No schedule processing or reopening history yet." />
            ) : (
              <DataTable
                caption="Schedule processing and reopening history"
                columns={columns}
                rows={items}
                getRowKey={(row) => row.id}
                minWidthClass="min-w-[68rem]"
              />
            )}
          </ListPanel>
        )}
      </ResourceContent>
    </div>
  );
}
