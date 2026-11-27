import type * as React from "react";

import { cn } from "@/lib/utils";

export interface DataTableColumn<T> {
  key: string;
  header: string;
  /** Renders the cell for a row. */
  cell: (row: T) => React.ReactNode;
  /** Marks the column whose cell names the row (row header; the title of a phone card). */
  isRowHeader?: boolean;
  /** Visually hide the header text (e.g. an actions column). */
  isHeaderHidden?: boolean;
  /** On phone cards, show this cell at the top right, next to the row header. */
  isCardAside?: boolean;
  /** Classes for this column's header and cells in the table (e.g. text-right). */
  className?: string;
}

interface DataTableProps<T> {
  /** Accessible description of the table, announced by screen readers. */
  caption: string;
  columns: readonly DataTableColumn<T>[];
  rows: readonly T[];
  getRowKey: (row: T) => string;
  /** Marks a row with an accent bar on its left (e.g. "this is one of my students"). */
  isRowAccented?: (row: T) => boolean;
  /** Greys a row out a little, e.g. an option that can't be chosen. */
  isRowMuted?: (row: T) => boolean;
  /** Tailwind min-width class for the table, so wide tables scroll instead of squeezing. */
  minWidthClass?: string;
  /** Fixes column widths to prevent column shifting across paginated pages. */
  tableFixed?: boolean;
}

const STAGGER_MS = 30;
const STAGGERED_ROWS = 8;

/** Rows arrive one after another; from the ninth on they arrive together, so a long list isn't slow. */
const staggerStyle = (rowIndex: number): React.CSSProperties => ({
  animationDelay: `${Math.min(rowIndex, STAGGERED_ROWS) * STAGGER_MS}ms`,
});

/**
 * Put `data-row-action` on a row's link or button to make the whole row open it.
 * Keyboard users keep using that element itself.
 */
const CLICKABLE_ROW =
  "transition-colors has-[[data-row-action]]:cursor-pointer has-[[data-row-action]]:hover:bg-muted/60 has-[[data-row-action]:focus-visible]:bg-muted";

function openRow(event: React.MouseEvent<HTMLElement>) {
  const target = event.target as Element;
  // A dialog opened from the row bubbles here through its portal.
  if (!event.currentTarget.contains(target)) return;
  // Other controls keep their own job, and selecting text isn't a click.
  if (target.closest("a, button, input, label, select, textarea")) return;
  if (window.getSelection()?.toString()) return;
  event.currentTarget.querySelector<HTMLElement>("[data-row-action]")?.click();
}

/**
 * The shared list: a table from tablet width up, stacked cards on phones, both
 * built from the same column definitions. Put it inside a ListPanel.
 */
export function DataTable<T>({
  caption,
  columns,
  rows,
  getRowKey,
  isRowAccented,
  isRowMuted,
  minWidthClass = "min-w-[40rem]",
  tableFixed = false,
}: DataTableProps<T>) {
  const rowHeader = columns.find((column) => column.isRowHeader);
  const asideColumns = columns.filter((column) => column.isCardAside);
  const detailColumns = columns.filter(
    (column) =>
      !column.isRowHeader && !column.isCardAside && !column.isHeaderHidden,
  );
  const actionColumns = columns.filter(
    (column) => column.isHeaderHidden && !column.isRowHeader,
  );

  return (
    <>
      <div className="relative hidden min-h-0 overflow-auto md:block">
        <table
          className={cn(
            "w-full border-collapse text-left text-base",
            tableFixed && "table-fixed",
            minWidthClass,
          )}
        >
          <caption className="sr-only">{caption}</caption>
          <thead className="sticky top-0 z-10 bg-card text-sm text-muted-foreground">
            <tr>
              {columns.map((column, index) => (
                <th
                  key={column.key}
                  scope="col"
                  className={cn(
                    "px-4 py-2.5 font-semibold",
                    index === 0 && "pl-5",
                    index === columns.length - 1 && "pr-5",
                    column.className,
                  )}
                >
                  <span className={cn(column.isHeaderHidden && "sr-only")}>
                    {column.header}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, rowIndex) => (
              <tr
                key={getRowKey(row)}
                style={staggerStyle(rowIndex)}
                onClick={openRow}
                className={cn(
                  "border-t border-border align-top motion-safe:animate-row-in",
                  CLICKABLE_ROW,
                  isRowMuted?.(row) && "opacity-60",
                )}
              >
                {columns.map((column, index) => {
                  const classes = cn(
                    "px-4 py-3.5 break-words",
                    index === 0 &&
                      (isRowAccented
                        ? cn(
                            "border-l-4 pl-4",
                            isRowAccented(row)
                              ? "border-l-primary"
                              : "border-l-transparent",
                          )
                        : "pl-5"),
                    index === columns.length - 1 && "pr-5",
                    column.className,
                  );
                  return column.isRowHeader ? (
                    <th
                      key={column.key}
                      scope="row"
                      className={cn("text-left font-normal", classes)}
                    >
                      {column.cell(row)}
                    </th>
                  ) : (
                    <td key={column.key} className={classes}>
                      {column.cell(row)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="md:hidden" aria-label={caption}>
        {rows.map((row, rowIndex) => (
          <li
            key={getRowKey(row)}
            style={staggerStyle(rowIndex)}
            onClick={openRow}
            className={cn(
              "border-t border-border px-4 py-4 first:border-t-0 motion-safe:animate-row-in",
              CLICKABLE_ROW,
              isRowMuted?.(row) && "opacity-60",
              isRowAccented &&
                cn(
                  "border-l-4",
                  isRowAccented(row)
                    ? "border-l-primary"
                    : "border-l-transparent",
                ),
            )}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">{rowHeader?.cell(row)}</div>
              {asideColumns.map((column) => (
                <div key={column.key} className="shrink-0">
                  {column.cell(row)}
                </div>
              ))}
            </div>
            {detailColumns.length > 0 && (
              <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
                {detailColumns.map((column) => (
                  <div key={column.key} className="contents">
                    <dt className="text-muted-foreground">{column.header}</dt>
                    <dd>{column.cell(row)}</dd>
                  </div>
                ))}
              </dl>
            )}
            {actionColumns.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
                {actionColumns.map((column) => (
                  <div key={column.key}>{column.cell(row)}</div>
                ))}
              </div>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
