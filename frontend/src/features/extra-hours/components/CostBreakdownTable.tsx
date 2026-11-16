import { DataTable, type DataTableColumn } from "@/components/DataTable";
import { StatusPill } from "@/components/StatusPill";

import { formatEgp } from "../requestRules";
import type { Item } from "../types";

const COLUMNS: readonly DataTableColumn<Item>[] = [
  {
    key: "course",
    header: "Course",
    isRowHeader: true,
    cell: (item) => (
      <div className="min-w-0">
        <span className="flex flex-wrap items-center gap-2">
          <span className="font-semibold">{item.code}</span>
          {item.repeated && <StatusPill tone="muted">Repeated</StatusPill>}
        </span>
        <p className="text-sm text-muted-foreground">{item.name}</p>
      </div>
    ),
  },
  {
    key: "hours",
    header: "Credit hours",
    className: "tabular-nums",
    cell: (item) => `${item.hours} h`,
  },
  {
    key: "rate",
    header: "Price per hour",
    className: "tabular-nums",
    cell: (item) => formatEgp(item.rateCents),
  },
  {
    key: "subtotal",
    header: "Subtotal",
    className: "text-right tabular-nums",
    cell: (item) => formatEgp(item.amountCents),
  },
];

interface CostBreakdownTableProps {
  items: readonly Item[];
}

/** #88: each course with its credit hours, price per hour and subtotal. */
export function CostBreakdownTable({ items }: CostBreakdownTableProps) {
  return (
    <DataTable
      caption="Courses and cost"
      columns={COLUMNS}
      rows={items}
      getRowKey={(item) => item.course}
      minWidthClass="min-w-[32rem]"
    />
  );
}
