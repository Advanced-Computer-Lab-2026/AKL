import * as React from "react";
import { Download } from "lucide-react";

import { Alert } from "@/components/Alert";
import { DataTable, type DataTableColumn } from "@/components/DataTable";
import { DateRangeField } from "@/components/DateRangeField";
import { ListEmptyState } from "@/components/ListEmptyState";
import { ListPanel } from "@/components/ListPanel";
import { PageHeader } from "@/components/PageHeader";
import { Pagination } from "@/components/Pagination";
import { ResourceContent } from "@/components/ResourceContent";
import { SearchFilterBar } from "@/components/SearchFilterBar";
import { SelectField } from "@/components/SelectField";
import { Spinner } from "@/components/Spinner";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useApiResource } from "@/hooks/useApiResource";
import { ApiError } from "@/lib/api";
import { DEFAULT_LIST_PAGE_SIZE } from "@/lib/pagination";
import { formatFullDateTime } from "@/lib/relativeTime";
import { saveFile } from "@/lib/saveFile";

import {
  downloadScheduleHistoryPdf,
  fetchScheduleHistory,
  type ScheduleHistoryRow,
} from "../api";

interface ScheduleHistoryViewProps {
  studentId?: string;
}

export function ScheduleHistoryView({ studentId }: ScheduleHistoryViewProps) {
  const { token } = useAuth();
  const [filters, setFilters] = React.useState({
    q: "",
    action: "",
    from: "",
    to: "",
  });
  const [page, setPage] = React.useState(1);
  const [pageSize, setPageSize] = React.useState(DEFAULT_LIST_PAGE_SIZE);
  const [isExporting, setIsExporting] = React.useState(false);
  const [exportError, setExportError] = React.useState<string | null>(null);
  const params = new URLSearchParams(
    Object.entries({
      q: filters.q,
      action: filters.action,
      from: filters.from,
      to: filters.to,
      page: String(page),
      limit: String(pageSize),
    }).filter(([, value]) => value),
  );
  if (studentId) params.set("studentId", studentId);
  const resource = useApiResource(fetchScheduleHistory, `?${params}`);
  const exportParams = new URLSearchParams(
    Object.entries({
      q: filters.q,
      action: filters.action,
      from: filters.from,
      to: filters.to,
    }).filter(([, value]) => value),
  );
  if (studentId) exportParams.set("studentId", studentId);
  const exportQueryString = exportParams.toString();
  const exportQuery = exportQueryString ? `?${exportQueryString}` : "";
  const setSearch = React.useCallback((q: string) => {
    setFilters((current) => ({ ...current, q }));
    setPage(1);
  }, []);
  const exportHistory = async () => {
    setIsExporting(true);
    setExportError(null);
    try {
      const { blob, fileName } = await downloadScheduleHistoryPdf(
        token,
        exportQuery,
      );
      saveFile(
        blob,
        fileName ??
          `schedule-history-${studentId ? "student" : "all-students"}.pdf`,
      );
    } catch (caught) {
      setExportError(
        caught instanceof ApiError
          ? caught.message
          : "The PDF couldn't be downloaded. Please try again.",
      );
    } finally {
      setIsExporting(false);
    }
  };
  const clearFilters = () => {
    setFilters({ q: "", action: "", from: "", to: "" });
    setPage(1);
  };
  const activeFilterCount =
    Number(Boolean(filters.q)) +
    Number(Boolean(filters.action)) +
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
              <SelectField
                id="schedule-history-action"
                label="Action"
                value={filters.action}
                onChange={(event) => {
                  setFilters((current) => ({
                    ...current,
                    action: event.target.value,
                  }));
                  setPage(1);
                }}
              >
                <option value="">All actions</option>
                <option value="PROCESSED">Processed</option>
                <option value="REOPENED">Reopened</option>
              </SelectField>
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
            aside={
              <Button
                variant="outline"
                disabled={isExporting}
                aria-busy={isExporting}
                onClick={exportHistory}
              >
                {isExporting ? <Spinner /> : <Download />}
                {isExporting ? "Preparing PDF…" : "Export PDF"}
              </Button>
            }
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
            {exportError && (
              <div className="px-5 pb-3">
                <Alert>{exportError}</Alert>
              </div>
            )}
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
