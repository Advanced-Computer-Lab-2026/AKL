import { Link } from "react-router";
import { DataTable, type DataTableColumn } from "@/components/DataTable";
import { Highlight } from "@/components/Highlight";
import { cn } from "@/lib/utils";

import {
  BLOCKING_PARTY_META,
  REQUEST_TYPE_LABELS,
  WORKFLOW_STATUS_META,
} from "../labels";
import type { PendingWorkStudentRow } from "../types";

interface PendingWorkTableProps {
  students: readonly PendingWorkStudentRow[];
  search?: string;
  getStudentHref: (studentId: string) => string;
}

export function PendingWorkTable({
  students,
  search = "",
  getStudentHref,
}: PendingWorkTableProps) {
  const columns: DataTableColumn<PendingWorkStudentRow>[] = [
    {
      key: "student",
      header: "Student",
      isRowHeader: true,
      cell: (row) => (
        <div className="min-w-0">
          <Link
            to={getStudentHref(row.studentId)}
            className="font-semibold text-primary underline-offset-4 hover:underline focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-ring"
          >
            <Highlight text={row.fullName} search={search} />
          </Link>
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
            <span className="tabular-nums font-mono font-medium">
              <Highlight text={row.gucId} search={search} />
            </span>
            <span>·</span>
            <span>Sem {row.currentSemester}</span>
            <span>·</span>
            <span>{row.major}</span>
            {row.academicStanding === "PROBATION" && (
              <>
                <span>·</span>
                <span className="rounded bg-pill-urgent/20 px-1 py-0.2 text-[10px] font-bold text-pill-urgent-foreground">
                  Probation
                </span>
              </>
            )}
          </div>
        </div>
      ),
    },
    {
      key: "type",
      header: "Type",
      cell: (row) => (
        <span
          className={cn(
            "rounded-md px-2 py-0.5 text-xs font-semibold",
            row.studentType === "ADVISING"
              ? "bg-primary/10 text-primary"
              : "bg-muted text-muted-foreground",
          )}
        >
          {row.studentType === "ADVISING" ? "Advising" : "Normal"}
        </span>
      ),
    },
    {
      key: "advisor",
      header: "Advisor",
      cell: (row) => {
        if (row.studentType === "NORMAL") {
          return <span className="text-xs text-muted-foreground">—</span>;
        }
        if (!row.advisor) {
          return (
            <span className="rounded bg-pill-urgent px-2 py-0.5 text-xs font-bold text-white">
              Unassigned
            </span>
          );
        }
        return (
          <div className="text-xs">
            <span className="font-medium text-foreground block truncate max-w-[12rem]">
              {row.advisor.fullName}
            </span>
            {row.advisor.isRemoved && (
              <span className="text-[10px] text-muted-foreground">
                (Inactive)
              </span>
            )}
          </div>
        );
      },
    },
    {
      key: "status",
      header: "Workflow Status",
      cell: (row) => {
        const meta = WORKFLOW_STATUS_META[row.workflowStatus] || {
          label: row.workflowStatus.replace(/_/g, " "),
          badgeClass: "bg-pill text-pill-foreground",
        };
        return (
          <span
            className={cn(
              "inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap",
              meta.badgeClass,
            )}
          >
            {meta.label}
          </span>
        );
      },
    },
    {
      key: "blockingStep",
      header: "Blocking Step",
      cell: (row) => {
        if (!row.blockingStep?.by) {
          return <span className="text-xs text-muted-foreground">None</span>;
        }
        const partyMeta = BLOCKING_PARTY_META[row.blockingStep.by] || {
          label: row.blockingStep.by,
          badgeClass: "bg-pill text-pill-foreground",
        };
        return (
          <div className="flex flex-col gap-1 max-w-[15rem]">
            <div className="flex items-center gap-1.5">
              <span
                className={cn(
                  "rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider",
                  partyMeta.badgeClass,
                )}
              >
                {partyMeta.label}
              </span>
            </div>
            <span className="text-xs text-muted-foreground leading-tight">
              {row.blockingStep.text}
            </span>
          </div>
        );
      },
    },
    {
      key: "requests",
      header: "Requests Awaiting Action",
      cell: (row) => {
        if (!row.pendingRequests?.length) {
          return <span className="text-xs text-muted-foreground">None</span>;
        }
        return (
          <div className="flex flex-wrap gap-1 max-w-[14rem]">
            {row.pendingRequests.map((req) => (
              <span
                key={req.id}
                className="rounded bg-pill-urgent px-1.5 py-0.5 text-[10px] font-semibold text-white whitespace-nowrap"
              >
                {REQUEST_TYPE_LABELS[req.type] || req.type}
              </span>
            ))}
          </div>
        );
      },
    },
    {
      key: "updatedAt",
      header: "Updated",
      className: "text-right tabular-nums text-xs text-muted-foreground",
      cell: (row) =>
        row.statusUpdatedAt
          ? new Date(row.statusUpdatedAt).toLocaleDateString("en-GB", {
              day: "numeric",
              month: "short",
            })
          : "—",
    },
    {
      key: "details",
      header: "Details",
      isHeaderHidden: true,
      className: "text-right text-sm whitespace-nowrap",
      cell: (row) => (
        <Link
          to={getStudentHref(row.studentId)}
          className="font-semibold text-primary underline-offset-4 hover:underline"
        >
          View details
          <span className="sr-only"> for {row.fullName}</span>
        </Link>
      ),
    },
  ];

  return (
    <DataTable
      caption="Coordinator Pending-Work Student List"
      columns={columns}
      rows={students}
      getRowKey={(row) => row.studentId}
      minWidthClass="min-w-[55rem]"
    />
  );
}
