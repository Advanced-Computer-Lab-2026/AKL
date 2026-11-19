import { useLocation } from "react-router";

import { DataTable, type DataTableColumn } from "@/components/DataTable";
import { Highlight } from "@/components/Highlight";
import { TransitionLink } from "@/components/TransitionLink";

import { formatDate } from "../labels";
import type { SlotChangeRow } from "../types";
import { SlotChangeStatusPill } from "./SlotChangeStatusPill";
import { SlotDescription } from "./SlotDescription";

interface SlotChangeListProps {
  requests: readonly SlotChangeRow[];
  /** Current search, to highlight what matched. */
  search: string;
  /** Opens a request (Req 46). */
  getDetailsHref: (requestId: string) => string;
  /** The Coordinator sees whose student each request is; an Advisor's are all their own. */
  showAdvisor: boolean;
}

const LINK_CLASS =
  "rounded-sm font-semibold text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50";

/**
 * One page of slot-change requests. The student's name and the "Review" or
 * "View" link open the request (Req 46); pending ones say "Review".
 */
export function SlotChangeList({
  requests,
  search,
  getDetailsHref,
  showAdvisor,
}: SlotChangeListProps) {
  // Remembered so the request's back link returns to this search, filters and page.
  const { search: listQuery } = useLocation();
  const columns: DataTableColumn<SlotChangeRow>[] = [
    {
      key: "student",
      header: "Student",
      isRowHeader: true,
      cell: (request) => (
        <div className="min-w-0">
          <TransitionLink
            to={getDetailsHref(request.id)}
            state={{ title: request.student?.fullName, listQuery }}
            sourceId={request.id}
            data-transition-source={request.id}
            className={`inline-block ${LINK_CLASS}`}
          >
            <Highlight
              text={request.student?.fullName ?? "Student"}
              search={search}
            />
          </TransitionLink>
          {request.student?.studentId && (
            <p className="mt-0.5 text-sm text-muted-foreground tabular-nums">
              <Highlight text={request.student.studentId} search={search} />
            </p>
          )}
          {request.student?.email && (
            <p className="min-w-0 truncate text-sm text-muted-foreground">
              <Highlight text={request.student.email} search={search} />
            </p>
          )}
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      isCardAside: true,
      cell: (request) => <SlotChangeStatusPill status={request.status} />,
    },
    {
      key: "course",
      header: "Course",
      cell: (request) => (
        <div className="min-w-0">
          <span className="font-semibold">
            <Highlight text={request.course?.code ?? "—"} search={search} />
          </span>
          <p className="text-sm text-muted-foreground">
            {request.course?.name}
          </p>
        </div>
      ),
    },
    {
      key: "slot",
      header: "Slot to change",
      cell: (request) => <SlotDescription slot={request.currentSlot} />,
    },
    ...(showAdvisor
      ? [
          {
            key: "advisor",
            header: "Advisor",
            className: "text-sm",
            cell: (request: SlotChangeRow) =>
              request.advisor?.fullName ?? (
                <span className="text-muted-foreground">Not assigned</span>
              ),
          },
        ]
      : []),
    {
      key: "submitted",
      header: "Submitted",
      className: "text-sm whitespace-nowrap tabular-nums",
      cell: (request) => formatDate(request.createdAt),
    },
    {
      key: "details",
      header: "Open",
      isHeaderHidden: true,
      className: "text-right text-sm whitespace-nowrap",
      cell: (request) => (
        <TransitionLink
          to={getDetailsHref(request.id)}
          state={{ title: request.student?.fullName, listQuery }}
          sourceId={request.id}
          className="font-semibold text-primary underline-offset-4 hover:underline"
        >
          {request.status === "PENDING" ? "Review" : "View details"}
          <span className="sr-only">
            {" "}
            {request.course?.code} request from {request.student?.fullName}
          </span>
        </TransitionLink>
      ),
    },
  ];

  return (
    <DataTable
      caption="Slot-change requests"
      columns={columns}
      rows={requests}
      getRowKey={(request) => request.id}
      minWidthClass={showAdvisor ? "min-w-[64rem]" : "min-w-[56rem]"}
    />
  );
}
