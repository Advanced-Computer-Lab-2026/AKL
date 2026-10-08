import type * as React from "react";

import { cn } from "@/lib/utils";

export interface DataTableColumn<T> {
  key: string;
  header: string;
  /** Renders the cell for a row. */
  cell: (row: T) => React.ReactNode;
  /** Marks the column whose cell names the row (rendered as a row header). */
  isRowHeader?: boolean;
  /** Visually hide the header text (e.g. an actions column). */
  isHeaderHidden?: boolean;
  className?: string;
}

interface DataTableProps<T> {
  /** Accessible description of the table, announced by screen readers. */
  caption: string;
  columns: readonly DataTableColumn<T>[];
  rows: readonly T[];
  getRowKey: (row: T) => string;
}

/** Themed, accessible table: scrolls sideways on narrow screens. */
export function DataTable<T>({
  caption,
  columns,
  rows,
  getRowKey,
}: DataTableProps<T>) {
  return (
    <div className="relative min-h-0 overflow-auto rounded-xl border border-border">
      <table className="w-full min-w-[40rem] border-collapse text-left text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead className="sticky top-0 z-10 bg-muted text-xs tracking-wide text-muted-foreground uppercase">
          <tr>
            {columns.map((column) => (
              <th
                key={column.key}
                scope="col"
                className={cn("px-4 py-3 font-semibold", column.className)}
              >
                <span className={cn(column.isHeaderHidden && "sr-only")}>
                  {column.header}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={getRowKey(row)}
              className="border-t border-border first:border-t-0"
            >
              {columns.map((column) =>
                column.isRowHeader ? (
                  <th
                    key={column.key}
                    scope="row"
                    className={cn("px-4 py-4 font-medium", column.className)}
                  >
                    {column.cell(row)}
                  </th>
                ) : (
                  <td
                    key={column.key}
                    className={cn("px-4 py-4", column.className)}
                  >
                    {column.cell(row)}
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
