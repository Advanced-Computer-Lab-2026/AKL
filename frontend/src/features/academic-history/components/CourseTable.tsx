import type * as React from "react";

import { cn } from "@/lib/utils";

export interface CourseColumn<T> {
  header: string;
  cell: (course: T) => React.ReactNode;
  /** Right-align numbers */
  isNumeric?: boolean;
  /**
   * Fixed width (a Tailwind class such as "w-28"). Give it to every column but
   * one, so tables that sit together (e.g. one per exam sitting) line up.
   */
  width?: string;
}

interface CourseTableProps<T> {
  caption: string;
  columns: CourseColumn<T>[];
  courses: T[];
  getKey: (course: T) => string;
  /** Below this the table scrolls; "min-w-lg" by default. */
  minWidthClass?: string;
}

const cellClass = "px-3 py-2.5 align-top first:pl-0 last:pr-0";

/**
 * A table from tablet width up; on phones each course is a small card with the
 * first column as its title and the rest as labelled lines.
 */
export function CourseTable<T>({
  caption,
  columns,
  courses,
  getKey,
  minWidthClass = "min-w-lg",
}: CourseTableProps<T>) {
  const [titleColumn, ...detailColumns] = columns;
  return (
    <>
      <ul className="flex flex-col divide-y divide-border md:hidden print:hidden">
        {courses.map((course) => (
          <li
            key={getKey(course)}
            className="flex flex-col gap-1.5 py-3 first:pt-0 last:pb-0"
          >
            {titleColumn && (
              <div className="text-sm font-semibold">
                {titleColumn.cell(course)}
              </div>
            )}
            <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 text-sm">
              {detailColumns.map(({ header, cell }) => (
                <div key={header} className="contents">
                  <dt className="text-muted-foreground">{header}</dt>
                  <dd className="min-w-0 text-right tabular-nums">
                    {cell(course)}
                  </dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
      <div className="-mx-1 hidden overflow-x-auto px-1 md:block print:block">
        <table
          className={cn(
            "w-full text-left text-sm",
            minWidthClass,
            columns.some((column) => column.width) && "table-fixed",
          )}
        >
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr className="border-b border-border text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              {columns.map(({ header, isNumeric, width }) => (
                <th
                  key={header}
                  scope="col"
                  className={cn(
                    cellClass,
                    "pb-2",
                    isNumeric && "text-right",
                    width,
                  )}
                >
                  {header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {courses.map((course) => (
              <tr
                key={getKey(course)}
                className="border-b border-border last:border-b-0"
              >
                {columns.map(({ header, cell, isNumeric }) => (
                  <td
                    key={header}
                    className={cn(
                      cellClass,
                      isNumeric && "text-right tabular-nums",
                    )}
                  >
                    {cell(course)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
