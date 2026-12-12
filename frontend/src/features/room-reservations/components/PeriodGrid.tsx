import * as React from "react";

import type { PeriodRef, RoomDay } from "../api";
import { DAY_LABEL, periodName } from "../labels";

interface PeriodGridProps<C extends PeriodRef> {
  /** Names the grid for screen readers. */
  caption: string;
  days: readonly { day: RoomDay; periods: readonly C[] }[];
  /** The content of one day and period; usually a button or a figure that fills the cell. */
  renderCell: (day: RoomDay, cell: C) => React.ReactNode;
}

/** The week as a grid: a row per day, a column per class period. Scrolls sideways on a narrow screen. */
export function PeriodGrid<C extends PeriodRef>({
  caption,
  days,
  renderCell,
}: PeriodGridProps<C>) {
  const header = days[0]?.periods ?? [];
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[28rem] border-separate border-spacing-1.5">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            <th scope="col" className="w-0">
              <span className="sr-only">Day</span>
            </th>
            {header.map(({ period, start, end }) => (
              <th
                key={period}
                scope="col"
                className="px-1 pb-1 text-center text-xs font-semibold text-muted-foreground"
              >
                <span className="block text-foreground">{periodName(period)}</span>
                <span className="block tabular-nums">
                  {start} to {end}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {days.map(({ day, periods }) => (
            <tr key={day}>
              <th
                scope="row"
                className="sticky left-0 bg-card pr-2 text-left text-sm font-semibold whitespace-nowrap"
              >
                {DAY_LABEL[day]}
              </th>
              {periods.map((cell) => (
                <td key={cell.period} className="p-0">
                  {renderCell(day, cell)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
