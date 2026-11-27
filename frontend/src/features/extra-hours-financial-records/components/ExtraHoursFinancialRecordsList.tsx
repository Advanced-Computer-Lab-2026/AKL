import * as React from "react";
import { Popover } from "@base-ui/react/popover";
import {
  ChevronDown,
  Download,
  FileSpreadsheet,
  FileText,
  ReceiptText,
} from "lucide-react";
import { useSearchParams } from "react-router";

import { Alert } from "@/components/Alert";
import { DataTable, type DataTableColumn } from "@/components/DataTable";
import { DateRangeField } from "@/components/DateRangeField";
import { Dialog } from "@/components/Dialog";
import { Highlight } from "@/components/Highlight";
import { ListEmptyState } from "@/components/ListEmptyState";
import { ListPanel } from "@/components/ListPanel";
import { MultiSelectField } from "@/components/MultiSelectField";
import { Pagination } from "@/components/Pagination";
import { ResourceContent } from "@/components/ResourceContent";
import { SearchFilterBar } from "@/components/SearchFilterBar";
import { Spinner } from "@/components/Spinner";
import { StatusPill } from "@/components/StatusPill";
import { Button } from "@/components/ui/button";
import {
  SETTLEMENT_OPTION_LABEL,
  SETTLEMENT_STATUS_LABEL,
  SETTLEMENT_STATUS_TONE,
} from "@/features/extra-hours/labels";
import { formatEgp } from "@/features/extra-hours/requestRules";
import { useApiResource } from "@/hooks/useApiResource";
import { useAuth } from "@/hooks/useAuth";
import { ApiError } from "@/lib/api";
import { DEFAULT_LIST_PAGE_SIZE } from "@/lib/pagination";
import { formatFullDateTime } from "@/lib/relativeTime";
import { saveFile } from "@/lib/saveFile";

import {
  downloadExtraHoursFinancialRecords,
  fetchExtraHoursFinancialRecords,
  type ExtraHoursFinancialRecord,
} from "../api";

const createColumns = (
  onView: (record: ExtraHoursFinancialRecord) => void,
  search = "",
): readonly DataTableColumn<ExtraHoursFinancialRecord>[] => [
  {
    key: "student",
    header: "Student",
    isRowHeader: true,
    className: "w-[25%]",
    cell: (record) => {
      const { student } = record;
      return student ? (
        <div className="min-w-0">
          <button
            type="button"
            data-row-action
            onClick={() => onView(record)}
            className="block max-w-48 truncate rounded-sm text-left font-semibold underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            title={student.fullName}
          >
            <Highlight text={student.fullName} search={search} />
          </button>
          <p className="text-sm text-muted-foreground tabular-nums">
            {student.studentId ? (
              <Highlight text={student.studentId} search={search} />
            ) : (
              "—"
            )}
          </p>
        </div>
      ) : (
        <button
          type="button"
          data-row-action
          onClick={() => onView(record)}
          className="rounded-sm text-left font-semibold underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          —
        </button>
      );
    },
  },
  {
    key: "amount",
    header: "Amount",
    isCardAside: true,
    className: "w-[14%] font-semibold tabular-nums",
    cell: ({ amountCents }) => (
      <span className="whitespace-nowrap">{formatEgp(amountCents)}</span>
    ),
  },
  {
    key: "option",
    header: "Settlement option",
    className: "w-[18%]",
    cell: ({ settlementOption }) => SETTLEMENT_OPTION_LABEL[settlementOption],
  },
  {
    key: "date",
    header: "Relevant date",
    className: "w-[28%]",
    cell: ({ date }) => (
      <time
        className="whitespace-nowrap"
        dateTime={date}
        title={formatFullDateTime(date)}
      >
        {formatFullDateTime(date)}
      </time>
    ),
  },
  {
    key: "status",
    header: "Status",
    className: "w-[15%]",
    cell: ({ status }) => (
      <StatusPill tone={SETTLEMENT_STATUS_TONE[status]}>
        {SETTLEMENT_STATUS_LABEL[status]}
      </StatusPill>
    ),
  },
];

const parseParamList = (raw: string | null) =>
  (raw ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

const SETTLEMENT_OPTION_OPTIONS = [
  { value: "WALLET", label: SETTLEMENT_OPTION_LABEL.WALLET },
  { value: "GATEWAY", label: SETTLEMENT_OPTION_LABEL.GATEWAY },
  { value: "INSTALLMENT", label: SETTLEMENT_OPTION_LABEL.INSTALLMENT },
];

const SETTLEMENT_STATUS_OPTIONS = [
  { value: "PROCESSING", label: SETTLEMENT_STATUS_LABEL.PROCESSING },
  { value: "PAID", label: SETTLEMENT_STATUS_LABEL.PAID },
  { value: "DEFERRED", label: SETTLEMENT_STATUS_LABEL.DEFERRED },
  { value: "FAILED", label: SETTLEMENT_STATUS_LABEL.FAILED },
  { value: "CANCELLED", label: SETTLEMENT_STATUS_LABEL.CANCELLED },
  { value: "REFUNDED", label: SETTLEMENT_STATUS_LABEL.REFUNDED },
];

function serializeParams(entries: Record<string, string | string[]>) {
  const result = new URLSearchParams();
  for (const [key, value] of Object.entries(entries)) {
    if (Array.isArray(value)) {
      if (value.length > 0) result.set(key, value.join(","));
    } else if (value) {
      result.set(key, value);
    }
  }
  return result;
}

export function ExtraHoursFinancialRecordsList() {
  const { token } = useAuth();
  const [searchParams] = useSearchParams();
  const [selectedRecord, setSelectedRecord] =
    React.useState<ExtraHoursFinancialRecord | null>(null);
  const [filters, setFilters] = React.useState(() => ({
    q: (searchParams.get("q") ?? "").trim(),
    settlementOption: parseParamList(searchParams.get("settlementOption")),
    status: parseParamList(searchParams.get("status")),
    from: (searchParams.get("from") ?? "").trim(),
    to: (searchParams.get("to") ?? "").trim(),
  }));
  const [page, setPage] = React.useState(1);
  const [pageSize, setPageSize] = React.useState(DEFAULT_LIST_PAGE_SIZE);
  const [exportFormat, setExportFormat] = React.useState<"csv" | "pdf" | null>(
    null,
  );
  const [exportMenuOpen, setExportMenuOpen] = React.useState(false);
  const [exportError, setExportError] = React.useState<string | null>(null);
  const params = serializeParams({
    ...filters,
    page: String(page),
    limit: String(pageSize),
  });
  const resource = useApiResource(
    fetchExtraHoursFinancialRecords,
    params.toString(),
  );
  const exportParams = serializeParams(filters);
  const exportQueryString = exportParams.toString();
  const exportQuery = exportQueryString ? `?${exportQueryString}` : "";
  const isExporting = exportFormat !== null;
  const exportRecords = async (format: "csv" | "pdf") => {
    setExportFormat(format);
    setExportMenuOpen(false);
    setExportError(null);
    try {
      const { blob, fileName } = await downloadExtraHoursFinancialRecords(
        token,
        exportQuery,
        format,
      );
      saveFile(blob, fileName ?? `extra-hours-financial-records.${format}`);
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
  const setSearch = React.useCallback((q: string) => {
    setFilters((current) => ({ ...current, q }));
    setPage(1);
  }, []);
  const columns = React.useMemo(
    () => createColumns(setSelectedRecord, filters.q),
    [filters.q],
  );
  const clearFilters = () => {
    setFilters({
      q: "",
      settlementOption: [],
      status: [],
      from: "",
      to: "",
    });
    setPage(1);
  };
  const activeFilterCount =
    Number(Boolean(filters.q)) +
    filters.settlementOption.length +
    filters.status.length +
    Number(Boolean(filters.from || filters.to));

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-5">
      <SearchFilterBar
        searchValue={filters.q}
        onSearch={setSearch}
        debounceMs={300}
        maxLength={100}
        searchLabel="Search financial records"
        placeholder="Student ID, request ID or transaction / charge reference"
        filters={{
          activeCount: activeFilterCount,
          onClear: clearFilters,
          panel: (
            <div className="grid gap-4 sm:grid-cols-2">
              <MultiSelectField
                id="extra-hours-financial-option"
                label="Settlement option"
                placeholder="All settlement options"
                value={filters.settlementOption}
                options={SETTLEMENT_OPTION_OPTIONS}
                onChange={(next) => {
                  setFilters((current) => ({
                    ...current,
                    settlementOption: next,
                  }));
                  setPage(1);
                }}
              />
              <MultiSelectField
                id="extra-hours-financial-status"
                label="Status"
                placeholder="All statuses"
                value={filters.status}
                options={SETTLEMENT_STATUS_OPTIONS}
                onChange={(next) => {
                  setFilters((current) => ({
                    ...current,
                    status: next,
                  }));
                  setPage(1);
                }}
              />
              <DateRangeField
                id="extra-hours-financial-date"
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
        loadingLabel="Loading extra-hours financial records"
      >
        {({ items, meta }) => (
          <ListPanel
            title="Extra-hours financial records"
            className={items.length === 0 ? "flex-1" : undefined}
            description={`${meta.total} ${meta.total === 1 ? "record" : "records"}`}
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
                      disabled={isExporting || meta.total === 0}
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
                        onClick={() => void exportRecords("csv")}
                      >
                        <FileSpreadsheet aria-hidden="true" />
                        Export CSV
                      </button>
                      <button
                        type="button"
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
                        onClick={() => void exportRecords("pdf")}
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
              meta.total > meta.limit ? (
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
            {exportError && <Alert>{exportError}</Alert>}
            {items.length === 0 ? (
              <ListEmptyState
                size="page"
                icon={ReceiptText}
                message={
                  activeFilterCount > 0
                    ? "No financial records match these filters."
                    : "No extra-hours financial records yet."
                }
              />
            ) : (
              <DataTable
                caption="Extra-hours financial records, newest first"
                columns={columns}
                rows={items}
                getRowKey={(record) => record.id}
                tableFixed
                minWidthClass="min-w-[52rem]"
              />
            )}
          </ListPanel>
        )}
      </ResourceContent>
      <FinancialRecordDetailsDialog
        record={selectedRecord}
        onClose={() => setSelectedRecord(null)}
      />
    </div>
  );
}

function FinancialRecordDetailsDialog({
  record,
  onClose,
}: {
  record: ExtraHoursFinancialRecord | null;
  onClose: () => void;
}) {
  const rows: Array<[string, React.ReactNode]> = record
    ? [
        ["Student", record.student?.fullName ?? "—"],
        ["Student ID", record.student?.studentId ?? "—"],
        ["Request ID", record.request?.id ?? "—"],
        [
          "Courses",
          record.request?.courseCodes.join(", ") || "Extra-hours request",
        ],
        [
          "Requested hours",
          record.request
            ? `${record.request.requestedHours} ${record.request.requestedHours === 1 ? "hour" : "hours"}`
            : "—",
        ],
        ["Amount", formatEgp(record.amountCents)],
        ["Settlement option", SETTLEMENT_OPTION_LABEL[record.settlementOption]],
        ["Transaction / charge reference", record.reference],
        [
          "Relevant date",
          <time dateTime={record.date}>{formatFullDateTime(record.date)}</time>,
        ],
        [
          "Status",
          <StatusPill tone={SETTLEMENT_STATUS_TONE[record.status]}>
            {SETTLEMENT_STATUS_LABEL[record.status]}
          </StatusPill>,
        ],
        ["Record ID", record.id],
      ]
    : [];

  return (
    <Dialog
      open={record !== null}
      onOpenChange={(open) => !open && onClose()}
      overline="Extra-hours financial record"
      title={record?.student?.fullName ?? "Record details"}
    >
      {record && (
        <dl className="grid gap-3 text-sm sm:grid-cols-[auto_1fr] sm:gap-x-5">
          {rows.map(([label, value]) => (
            <div key={label} className="contents">
              <dt className="font-semibold text-muted-foreground">{label}</dt>
              <dd className="min-w-0 break-words">{value}</dd>
            </div>
          ))}
        </dl>
      )}
    </Dialog>
  );
}
