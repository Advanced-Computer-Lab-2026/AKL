import * as React from "react";
import { Popover } from "@base-ui/react/popover";
import { ChevronDown, Download, FileSpreadsheet, FileText } from "lucide-react";
import { useSearchParams } from "react-router";

import { Alert } from "@/components/Alert";
import { DataTable, type DataTableColumn } from "@/components/DataTable";
import { DateRangeField } from "@/components/DateRangeField";
import { Dialog } from "@/components/Dialog";
import { ListEmptyState } from "@/components/ListEmptyState";
import { ListPanel } from "@/components/ListPanel";
import { Pagination } from "@/components/Pagination";
import { ResourceContent } from "@/components/ResourceContent";
import { SearchFilterBar } from "@/components/SearchFilterBar";
import { SelectField } from "@/components/SelectField";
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

const LINK_CLASS =
  "cursor-pointer font-semibold text-primary underline-offset-4 hover:underline";

const COMPACT_DATE_TIME = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
});

const createColumns = (
  onView: (record: ExtraHoursFinancialRecord) => void,
): readonly DataTableColumn<ExtraHoursFinancialRecord>[] => [
  {
    key: "student",
    header: "Student",
    isRowHeader: true,
    cell: ({ student }) =>
      student ? (
        <div className="min-w-0">
          <span
            className="block max-w-48 truncate font-semibold"
            title={student.fullName}
          >
            {student.fullName}
          </span>
          <p className="text-sm text-muted-foreground tabular-nums">
            {student.studentId ?? "—"}
          </p>
        </div>
      ) : (
        "—"
      ),
  },
  {
    key: "request",
    header: "Request",
    cell: ({ request }) =>
      request ? (
        <div className="min-w-0">
          <span
            className="block max-w-40 truncate font-medium"
            title={request.courseCodes.join(", ") || "Extra-hours request"}
          >
            {request.courseCodes.length > 0
              ? `${request.courseCodes.slice(0, 2).join(", ")}${request.courseCodes.length > 2 ? ` +${request.courseCodes.length - 2}` : ""}`
              : "Extra-hours request"}
          </span>
          <p className="text-sm text-muted-foreground tabular-nums">
            Request …{request.id.slice(-6)} · {request.requestedHours}{" "}
            {request.requestedHours === 1 ? "hour" : "hours"}
          </p>
        </div>
      ) : (
        "—"
      ),
  },
  {
    key: "amount",
    header: "Amount",
    isCardAside: true,
    className: "text-right font-semibold tabular-nums",
    cell: ({ amountCents }) => (
      <span className="whitespace-nowrap">{formatEgp(amountCents)}</span>
    ),
  },
  {
    key: "option",
    header: "Settlement option",
    cell: ({ settlementOption }) => SETTLEMENT_OPTION_LABEL[settlementOption],
  },
  {
    key: "reference",
    header: "Transaction / charge reference",
    cell: ({ reference }) => (
      <span
        className="block max-w-40 truncate font-mono text-sm"
        title={reference}
      >
        {reference}
      </span>
    ),
  },
  {
    key: "date",
    header: "Relevant date",
    cell: ({ date }) => (
      <time
        className="whitespace-nowrap"
        dateTime={date}
        title={formatFullDateTime(date)}
      >
        {COMPACT_DATE_TIME.format(new Date(date))}
      </time>
    ),
  },
  {
    key: "status",
    header: "Status",
    cell: ({ status }) => (
      <StatusPill tone={SETTLEMENT_STATUS_TONE[status]}>
        {SETTLEMENT_STATUS_LABEL[status]}
      </StatusPill>
    ),
  },
  {
    key: "details",
    header: "Details",
    isHeaderHidden: true,
    className: "text-right text-sm",
    cell: (record) => (
      <button
        type="button"
        className={LINK_CLASS}
        onClick={() => onView(record)}
      >
        View details
        <span className="sr-only">
          {" "}
          for {record.student?.fullName ?? "financial record"}
        </span>
      </button>
    ),
  },
];

export function ExtraHoursFinancialRecordsList() {
  const { token } = useAuth();
  const [searchParams] = useSearchParams();
  const [selectedRecord, setSelectedRecord] =
    React.useState<ExtraHoursFinancialRecord | null>(null);
  const [filters, setFilters] = React.useState(() => ({
    q: (searchParams.get("q") ?? "").trim(),
    settlementOption: (searchParams.get("settlementOption") ?? "").trim(),
    status: (searchParams.get("status") ?? "").trim(),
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
  const params = new URLSearchParams(
    Object.entries({
      ...filters,
      page: String(page),
      limit: String(pageSize),
    }).filter(([, value]) => value),
  );
  const resource = useApiResource(
    fetchExtraHoursFinancialRecords,
    params.toString(),
  );
  const exportParams = new URLSearchParams(
    Object.entries(filters).filter(([, value]) => value),
  );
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
  const columns = React.useMemo(() => createColumns(setSelectedRecord), []);
  const clearFilters = () => {
    setFilters({
      q: "",
      settlementOption: "",
      status: "",
      from: "",
      to: "",
    });
    setPage(1);
  };
  const activeFilterCount =
    Number(Boolean(filters.q)) +
    Number(Boolean(filters.settlementOption)) +
    Number(Boolean(filters.status)) +
    Number(Boolean(filters.from || filters.to));

  return (
    <div className="flex flex-col gap-5">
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
              <SelectField
                id="extra-hours-financial-option"
                label="Settlement option"
                value={filters.settlementOption}
                onChange={(event) => {
                  setFilters((current) => ({
                    ...current,
                    settlementOption: event.target.value,
                  }));
                  setPage(1);
                }}
              >
                <option value="">All settlement options</option>
                <option value="WALLET">Wallet</option>
                <option value="GATEWAY">Card payment</option>
                <option value="INSTALLMENT">Next installment</option>
              </SelectField>
              <SelectField
                id="extra-hours-financial-status"
                label="Status"
                value={filters.status}
                onChange={(event) => {
                  setFilters((current) => ({
                    ...current,
                    status: event.target.value,
                  }));
                  setPage(1);
                }}
              >
                <option value="">All statuses</option>
                <option value="PROCESSING">Processing</option>
                <option value="PAID">Paid</option>
                <option value="DEFERRED">Deferred</option>
                <option value="FAILED">Failed</option>
                <option value="CANCELLED">Cancelled</option>
                <option value="REFUNDED">Refunded</option>
              </SelectField>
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
                      variant="outline"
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
                minWidthClass="min-w-[72rem]"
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
