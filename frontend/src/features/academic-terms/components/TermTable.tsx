import { formatTerm } from "@/lib/terms";
import { Pencil } from "lucide-react";

import { TransitionLink } from "@/components/TransitionLink";
import { DataTable, type DataTableColumn } from "@/components/DataTable";
import { Highlight } from "@/components/Highlight";
import { StatusPill } from "@/components/StatusPill";
import { Button } from "@/components/ui/button";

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
  /** Current search, to highlight what matched. */
  search: string;
}

export function TermTable({ terms, getEditHref, search }: TermTableProps) {
  const columns: DataTableColumn<AcademicTerm>[] = [
    {
      key: "term",
      header: "Term",
      isRowHeader: true,
      cell: (term) => (
        <span data-transition-source={term.id} className="inline-block">
          <Highlight text={formatTerm(term)} search={search} />
        </span>
      ),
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
          <Highlight
            text={TERM_STATUS_LABEL[term.status]}
            search={search}
            // Upcoming is the same pale green as the normal highlight, so it needs the stronger one.
            tone={STATUS_TONE[term.status] === "default" ? "onPill" : "default"}
          />
        </StatusPill>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      isHeaderHidden: true,
      className: "text-right",
      cell: (term) => (
        <Button
          variant="ghost"
          size="icon-sm"
          title="Edit"
          render={
            <TransitionLink to={getEditHref(term.id)} sourceId={term.id} />
          }
        >
          <Pencil />
          <span className="sr-only">Edit {formatTerm(term)} term</span>
        </Button>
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
