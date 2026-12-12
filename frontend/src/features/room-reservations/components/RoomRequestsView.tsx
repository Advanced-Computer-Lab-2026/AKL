import * as React from "react";
import { Inbox } from "lucide-react";

import { DataTable, type DataTableColumn } from "@/components/DataTable";
import { DateField } from "@/components/DateField";
import { Highlight } from "@/components/Highlight";
import { ListEmptyState } from "@/components/ListEmptyState";
import { ListPanel } from "@/components/ListPanel";
import { MultiSelectField } from "@/components/MultiSelectField";
import { Pagination } from "@/components/Pagination";
import { ResourceContent } from "@/components/ResourceContent";
import { SearchFilterBar } from "@/components/SearchFilterBar";
import { SelectField } from "@/components/SelectField";
import { useApiResource } from "@/hooks/useApiResource";
import { formatDate } from "@/lib/dateTime";
import { DEFAULT_LIST_PAGE_SIZE } from "@/lib/pagination";

import { fetchRoomRequests, type RoomRequestRow } from "../api";
import {
  DAY_LABEL,
  REASON_LABEL,
  ROOM_TYPES,
  ROOM_TYPE_LABEL,
  STATUS_LABEL,
  whenLabel,
} from "../labels";
import { RoomRequestDialog } from "./RoomRequestDialog";
import { RoomRequestStatusPill } from "./RoomRequestStatusPill";

const columnsFor = (
  search: string,
  onOpen: (row: RoomRequestRow) => void,
): readonly DataTableColumn<RoomRequestRow>[] => [
  {
    key: "student",
    header: "Student",
    isRowHeader: true,
    cell: (row) =>
      row.student ? (
        <div className="min-w-0">
          <button
            type="button"
            data-row-action
            onClick={() => onOpen(row)}
            className="whitespace-nowrap rounded-sm text-left font-semibold underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <Highlight text={row.student.fullName} search={search} />
          </button>
          {row.student.studentId && (
            <p className="text-sm text-muted-foreground tabular-nums">
              <Highlight text={row.student.studentId} search={search} />
            </p>
          )}
        </div>
      ) : (
        <button type="button" data-row-action onClick={() => onOpen(row)}>
          —
        </button>
      ),
  },
  {
    key: "room",
    header: "Room type",
    cell: (row) => (
      <div className="min-w-0">
        <span className="font-semibold whitespace-nowrap">
          {ROOM_TYPE_LABEL[row.roomType]}
        </span>
        <p className="text-sm text-muted-foreground tabular-nums">
          {whenLabel(row.day, row.start, row.end)}
        </p>
      </div>
    ),
  },
  {
    key: "reason",
    header: "Reason",
    cell: (row) => (
      <div className="min-w-0">
        <span>{REASON_LABEL[row.reason]}</span>
        {row.note && (
          <p className="line-clamp-2 text-sm text-muted-foreground">
            {row.note}
          </p>
        )}
      </div>
    ),
  },
  {
    key: "space",
    header: "Space or room",
    className: "text-sm tabular-nums",
    cell: (row) => {
      if (row.room) return <span className="font-semibold">{row.room.name}</span>;
      if (!row.capacity) return "—";
      if (row.capacity.total === 0) return "No room free";
      return row.capacity.remaining === 0
        ? "Full"
        : `${row.capacity.remaining} of ${row.capacity.total} left`;
    },
  },
  {
    key: "status",
    header: "Status",
    isCardAside: true,
    cell: ({ status }) => <RoomRequestStatusPill status={status} />,
  },
  {
    key: "requested",
    header: "Sent",
    className: "text-sm whitespace-nowrap tabular-nums",
    cell: ({ createdAt }) => formatDate(createdAt),
  },
];

/**
 * Every room request of the week, pending first. The coordinator opens one to give the student a
 * room of the requested type, or to reject it with a note. Filters reach earlier weeks.
 */
export function RoomRequestsView() {
  const [search, setSearch] = React.useState("");
  const [status, setStatus] = React.useState<string[]>([]);
  const [roomType, setRoomType] = React.useState("");
  const [day, setDay] = React.useState("");
  const [reason, setReason] = React.useState("");
  const [after, setAfter] = React.useState("");
  const [scope, setScope] = React.useState<"week" | "all">("week");
  const [order, setOrder] = React.useState<"newest" | "oldest">("newest");
  const [page, setPage] = React.useState(1);
  const [pageSize, setPageSize] = React.useState(DEFAULT_LIST_PAGE_SIZE);
  const [open, setOpen] = React.useState<RoomRequestRow | null>(null);

  const filters: Record<string, string> = { scope, order };
  if (search.trim()) filters.q = search.trim();
  if (status.length > 0) filters.status = status.join(",");
  if (roomType) filters.roomType = roomType;
  if (day) filters.day = day;
  if (reason) filters.reason = reason;
  if (after) filters.after = after;
  const query = new URLSearchParams({
    ...filters,
    page: String(page),
    limit: String(pageSize),
  }).toString();
  const resource = useApiResource(fetchRoomRequests, query);

  const activeCount =
    (search.trim() ? 1 : 0) +
    (status.length > 0 ? 1 : 0) +
    (roomType ? 1 : 0) +
    (day ? 1 : 0) +
    (reason ? 1 : 0) +
    (after ? 1 : 0) +
    (scope === "all" ? 1 : 0) +
    (order === "oldest" ? 1 : 0);

  const reset = <T,>(set: (value: T) => void) => (value: T) => {
    set(value);
    setPage(1);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-6">
      <SearchFilterBar
        searchValue={search}
        onSearch={reset(setSearch)}
        debounceMs={300}
        maxLength={100}
        searchLabel="Search room requests by student name or ID"
        placeholder="Student name, email or ID"
        filters={{
          activeCount,
          onClear: () => {
            setSearch("");
            setStatus([]);
            setRoomType("");
            setDay("");
            setReason("");
            setAfter("");
            setScope("week");
            setOrder("newest");
            setPage(1);
          },
          panel: (
            <div className="grid gap-4 sm:grid-cols-2">
              <SelectField
                id="filter-room-scope"
                label="Show"
                value={scope}
                onChange={(event) =>
                  reset(setScope)(event.target.value as "week" | "all")
                }
              >
                <option value="week">This week's requests</option>
                <option value="all">Requests from every week</option>
              </SelectField>
              <SelectField
                id="filter-room-order"
                label="Order by date sent"
                value={order}
                onChange={(event) =>
                  reset(setOrder)(event.target.value as "newest" | "oldest")
                }
              >
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
              </SelectField>
              <MultiSelectField
                id="filter-room-status"
                label="Status"
                placeholder="All statuses"
                value={status}
                onChange={reset(setStatus)}
              >
                {(["PENDING", "APPROVED", "REJECTED", "CANCELLED"] as const).map(
                  (value) => (
                    <option key={value} value={value}>
                      {STATUS_LABEL[value]}
                    </option>
                  ),
                )}
              </MultiSelectField>
              <SelectField
                id="filter-room-type"
                label="Room type"
                value={roomType}
                onChange={(event) => reset(setRoomType)(event.target.value)}
              >
                <option value="">All room types</option>
                {ROOM_TYPES.map(({ value, label }) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </SelectField>
              <SelectField
                id="filter-room-day"
                label="Day"
                value={day}
                onChange={(event) => reset(setDay)(event.target.value)}
              >
                <option value="">Any day</option>
                {Object.entries(DAY_LABEL).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </SelectField>
              <SelectField
                id="filter-room-reason"
                label="Reason"
                value={reason}
                onChange={(event) => reset(setReason)(event.target.value)}
              >
                <option value="">Any reason</option>
                {Object.entries(REASON_LABEL).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </SelectField>
              <DateField
                id="filter-room-after"
                label="Sent on or after"
                value={after}
                onChange={reset(setAfter)}
              />
            </div>
          ),
        }}
      />
      <ResourceContent
        state={resource.state}
        onRetry={resource.reload}
        loadingLabel="Loading room requests"
      >
        {({ items, meta }) => (
          <ListPanel
            title="Room requests"
            isTitleVisible={false}
            className={items.length === 0 ? "flex-1" : undefined}
            description={`${meta.total} ${meta.total === 1 ? "request" : "requests"}${scope === "week" ? " this week" : " from every week"}`}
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
            {items.length === 0 ? (
              <ListEmptyState
                size="page"
                icon={Inbox}
                message={
                  activeCount > 0
                    ? "No room request matches these filters."
                    : "No room requests this week yet."
                }
              />
            ) : (
              <DataTable
                caption="Room requests"
                columns={columnsFor(filters.q ?? "", setOpen)}
                rows={items}
                getRowKey={(row) => row.id}
                minWidthClass="min-w-[56rem]"
              />
            )}
          </ListPanel>
        )}
      </ResourceContent>
      {/* A new key per request starts the decision form fresh. */}
      <RoomRequestDialog
        key={open?.id ?? "none"}
        row={open}
        onClose={() => setOpen(null)}
        onDecided={() => {
          setOpen(null);
          resource.reload();
        }}
      />
    </div>
  );
}
