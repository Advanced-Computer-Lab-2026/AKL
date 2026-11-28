import * as React from "react";
import { Popover } from "@base-ui/react/popover";
import {
  ChevronDown,
  Download,
  FileSpreadsheet,
  FileText,
  History,
} from "lucide-react";

import { Alert } from "@/components/Alert";
import { DataTable, type DataTableColumn } from "@/components/DataTable";
import { DateRangeField } from "@/components/DateRangeField";
import { Highlight } from "@/components/Highlight";
import { ListEmptyState } from "@/components/ListEmptyState";
import { ListPanel } from "@/components/ListPanel";
import { PageHeader } from "@/components/PageHeader";
import { Pagination } from "@/components/Pagination";
import { ResourceContent } from "@/components/ResourceContent";
import { SearchFilterBar } from "@/components/SearchFilterBar";
import { MultiSelectField } from "@/components/MultiSelectField";
import { Spinner } from "@/components/Spinner";
import { ROW_ACTION_CLASS, RowActionLabel } from "@/components/RowActionLabel";
import { TransitionLink } from "@/components/TransitionLink";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useApiResource } from "@/hooks/useApiResource";
import { ApiError } from "@/lib/api";
import { DEFAULT_LIST_PAGE_SIZE } from "@/lib/pagination";
import { formatFullDateTime } from "@/lib/relativeTime";
import { studentPagePath } from "@/lib/routes";
import { saveFile } from "@/lib/saveFile";

import {
  downloadScheduleHistoryCsv,
  downloadScheduleHistoryPdf,
  fetchScheduleHistory,
  type ScheduleHistoryRow,
} from "../api";

interface ScheduleHistoryViewProps {
  studentId?: string;
}

export function ScheduleHistoryView({ studentId }: ScheduleHistoryViewProps) {
  const { token, user } = useAuth();
  const [filters, setFilters] = React.useState({
    q: "",
    action: [] as string[],
    from: "",
    to: "",
  });
  const [page, setPage] = React.useState(1);
  const [pageSize, setPageSize] = React.useState(DEFAULT_LIST_PAGE_SIZE);
  const [exportFormat, setExportFormat] = React.useState<"csv" | "pdf" | null>(
    null,
  );
  const [exportMenuOpen, setExportMenuOpen] = React.useState(false);
  const [exportError, setExportError] = React.useState<string | null>(null);
  const params = new URLSearchParams(
    Object.entries({
      q: filters.q,
      action: filters.action,
      from: filters.from,
      to: filters.to,
      page: String(page),
      limit: String(pageSize),
    })
      .filter(([, value]) => value)
      .map(([key, value]) => [
        key,
        Array.isArray(value) ? value.join(",") : value,
      ]),
  );
  if (studentId) params.set("studentId", studentId);
  const resource = useApiResource(fetchScheduleHistory, `?${params}`);
  const exportParams = new URLSearchParams(
    Object.entries({
      q: filters.q,
      action: filters.action,
      from: filters.from,
      to: filters.to,
    })
      .filter(([, value]) => value)
      .map(([key, value]) => [
        key,
        Array.isArray(value) ? value.join(",") : value,
      ]),
  );
  if (studentId) exportParams.set("studentId", studentId);
  const exportQueryString = exportParams.toString();
  const exportQuery = exportQueryString ? `?${exportQueryString}` : "";
  const isExporting = exportFormat !== null;
  const setSearch = React.useCallback((q: string) => {
    setFilters((current) => ({ ...current, q }));
    setPage(1);
  }, []);
  const exportHistory = async (format: "csv" | "pdf") => {
    setExportFormat(format);
    setExportMenuOpen(false);
    setExportError(null);
    try {
      const download =
        format === "pdf"
          ? downloadScheduleHistoryPdf
          : downloadScheduleHistoryCsv;
      const { blob, fileName } = await download(token, exportQuery);
      saveFile(
        blob,
        fileName ??
          `schedule-history-${studentId ? "student" : "all-students"}.${format}`,
      );
    } catch (caught) {
      setExportError(
        caught instanceof ApiError
          ? caught.message
          : `The ${format.toUpperCase()} couldn't be downloaded. Please try again.`,
      );
    } finally {
      setExportFormat(null);
    }
  };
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
    cell: (row) => {
      const canOpenStudentHistory =
        user?.role === "COORDINATOR" || user?.role === "ADMINISTRATOR";
      return (
        <div className="min-w-0">
          {canOpenStudentHistory ? (
            <TransitionLink
              to={studentPagePath(
                user.role,
                row.student.id,
                "schedule-history",
              )}
              state={{ title: row.student.fullName }}
              sourceId={row.id}
              data-transition-source={row.id}
              data-row-action
              className={`${ROW_ACTION_CLASS} font-semibold text-primary`}
            >
              <RowActionLabel>
                <Highlight text={row.student.fullName} search={filters.q} />
              </RowActionLabel>
            </TransitionLink>
          ) : (
            <span className="font-semibold">
              <Highlight text={row.student.fullName} search={filters.q} />
            </span>
          )}
          <p className="text-sm text-muted-foreground tabular-nums">
            {row.student.studentId ? (
              <Highlight text={row.student.studentId} search={filters.q} />
            ) : (
              "—"
            )}
          </p>
        </div>
      );
    },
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
          <span className="font-medium">
            <Highlight text={row.staff.fullName} search={filters.q} />
          </span>
          <p className="break-all text-sm text-muted-foreground">
            <Highlight text={row.staff.email} search={filters.q} />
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
    <div className="flex min-h-0 flex-1 flex-col gap-5">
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
        placeholder={
          studentId
            ? "Staff name or staff email"
            : "Student ID, staff name or staff email"
        }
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
            title="Schedule History"
            isTitleVisible={Boolean(studentId)}
            className={items.length === 0 ? "flex-1" : undefined}
            description={`${meta.total} ${meta.total === 1 ? "action" : "actions"}`}
            aside={
              <Popover.Root
                open={exportMenuOpen}
                onOpenChange={setExportMenuOpen}
              >
                <Popover.Trigger
                  render={
                    <Button
                      type="button"
                      variant="default"
                      disabled={isExporting}
                      aria-busy={isExporting}
                    />
                  }
                >
                  {isExporting ? <Spinner /> : <Download />}
                  Export
                  <ChevronDown aria-hidden="true" />
                </Popover.Trigger>
                <Popover.Portal>
                  <Popover.Positioner
                    side="bottom"
                    align="end"
                    sideOffset={4}
                    className="z-50"
                  >
                    <Popover.Popup className="min-w-40 rounded-xl border border-border bg-popover p-1 text-popover-foreground shadow-lg outline-none">
                      <Popover.Title className="sr-only">
                        Export format
                      </Popover.Title>
                      <button
                        type="button"
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
                        onClick={() => void exportHistory("csv")}
                      >
                        <FileSpreadsheet aria-hidden="true" />
                        Export CSV
                      </button>
                      <button
                        type="button"
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
                        onClick={() => void exportHistory("pdf")}
                      >
                        <FileText aria-hidden="true" />
                        Export PDF
                      </button>
                    </Popover.Popup>
                  </Popover.Positioner>
                </Popover.Portal>
              </Popover.Root>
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
              <ListEmptyState
                size="page"
                icon={History}
                message="No schedule processing or reopening history yet."
              />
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
