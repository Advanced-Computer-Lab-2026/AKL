import { Link } from "react-router";

import { DataTable, type DataTableColumn } from "@/components/DataTable";
import { StatusPill } from "@/components/StatusPill";
import { SEASON_LABEL } from "@/lib/academic-enums";

import {
  formatTermDate,
  formatTermDateRange,
  TERM_STATUS_LABEL,
} from "../labels";
import type { AcademicTerm, TermStatus } from "../types";

const STATUS_TONE = {
  CURRENT: "active",
  UPCOMING: "default",
  PAST: "muted",
} as const satisfies Record<TermStatus, "active" | "default" | "muted">;

interface TermTableProps {
  terms: readonly AcademicTerm[];
  /** Builds the edit link for a term. */
  getEditHref: (termId: string) => string;
}

export function TermTable({ terms, getEditHref }: TermTableProps) {
  const columns: DataTableColumn<AcademicTerm>[] = [
    {
      key: "term",
      header: "Term",
      isRowHeader: true,
      cell: (term) => `${term.academicYear} ${SEASON_LABEL[term.season]}`,
    },
    {
      key: "term-period",
      header: "Term period",
      cell: (term) => formatTermDateRange(term.termStart, term.termEnd),
    },
    {
      key: "teaching-period",
      header: "Teaching period",
      cell: (term) => formatTermDateRange(term.teachingStart, term.teachingEnd),
    },
    {
      key: "advising",
      header: "Advising deadline",
      cell: (term) => formatTermDate(term.advisingDeadline),
    },
    {
      key: "swap",
      header: "Swap deadline",
      cell: (term) => formatTermDate(term.swapDeadline),
    },
    {
      key: "status",
      header: "Status",
      cell: (term) => (
        <StatusPill tone={STATUS_TONE[term.status]}>
          {TERM_STATUS_LABEL[term.status]}
        </StatusPill>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      isHeaderHidden: true,
      className: "text-right",
      cell: (term) => (
        <Link
          to={getEditHref(term.id)}
          className="font-semibold text-primary underline-offset-4 hover:underline"
        >
          Edit
          <span className="sr-only">
            {" "}
            {term.academicYear} {SEASON_LABEL[term.season]} term
          </span>
        </Link>
      ),
    },
  ];

  return (
    <DataTable
      caption="Academic terms and their dates"
      columns={columns}
      rows={terms}
      getRowKey={(term) => term.id}
    />
  );
}
