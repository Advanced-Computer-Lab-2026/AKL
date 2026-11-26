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

/** Scrolls sideways on narrow screens instead of squashing the columns. */
export function CourseTable<T>({
  caption,
  columns,
  courses,
  getKey,
  minWidthClass = "min-w-lg",
}: CourseTableProps<T>) {
  return (
    <div className="-mx-1 overflow-x-auto px-1">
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
  );
}
