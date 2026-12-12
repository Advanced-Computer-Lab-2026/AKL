import * as React from "react";

import type { PeriodRef, RoomDay } from "../api";
import { cn } from "@/lib/utils";

import { DAY_LABEL, periodName } from "../labels";

const JS_DAY: Record<number, RoomDay | undefined> = {
  6: "SATURDAY",
  0: "SUNDAY",
  1: "MONDAY",
  2: "TUESDAY",
  3: "WEDNESDAY",
  4: "THURSDAY",
};

interface PeriodGridProps<C extends PeriodRef> {
  /** Names the grid for screen readers. */
  caption: string;
  days: readonly { day: RoomDay; periods: readonly C[] }[];
  /** The content of one day and period; usually a button or a figure that fills the cell. */
  renderCell: (day: RoomDay, cell: C) => React.ReactNode;
}

/**
 * The week as a grid: a row per day, a column per class period. On phones,
 * where the grid would scroll sideways, it is a tab per day and that day's
 * periods as a list instead.
 */
export function PeriodGrid<C extends PeriodRef>({
  caption,
  days,
  renderCell,
}: PeriodGridProps<C>) {
  const header = days[0]?.periods ?? [];
  return (
    <>
      <div className="md:hidden">
        <DayTabs caption={caption} days={days} renderCell={renderCell} />
      </div>
      <div className="hidden overflow-x-auto md:block">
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
                  <span className="block text-foreground">
                    {periodName(period)}
                  </span>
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
    </>
  );
}

/** The phone version: pick a day, then its periods one under the other. */
function DayTabs<C extends PeriodRef>({
  caption,
  days,
  renderCell,
}: PeriodGridProps<C>) {
  const idBase = React.useId();
  const tabRefs = React.useRef<(HTMLButtonElement | null)[]>([]);
  const today = JS_DAY[new Date().getDay()];
  const [picked, setPicked] = React.useState<RoomDay | null>(null);
  const index = Math.max(
    0,
    days.findIndex(({ day }) => day === (picked ?? today)),
  );
  const current = days[index];
  if (!current) return null;

  const moveFocus = (event: React.KeyboardEvent, at: number) => {
    const last = days.length - 1;
    const next =
      event.key === "ArrowRight"
        ? at === last
          ? 0
          : at + 1
        : event.key === "ArrowLeft"
          ? at === 0
            ? last
            : at - 1
          : event.key === "Home"
            ? 0
            : event.key === "End"
              ? last
              : null;
    if (next === null) return;
    event.preventDefault();
    setPicked(days[next]!.day);
    tabRefs.current[next]?.focus();
  };

  return (
    <div className="flex flex-col gap-3">
      <div
        role="tablist"
        aria-label={caption}
        className="grid gap-1 rounded-xl bg-muted p-1"
        style={{
          gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))`,
        }}
      >
        {days.map(({ day }, at) => {
          const isSelected = at === index;
          return (
            <button
              key={day}
              ref={(el) => {
                tabRefs.current[at] = el;
              }}
              type="button"
              role="tab"
              id={`${idBase}-tab-${day}`}
              aria-selected={isSelected}
              aria-controls={`${idBase}-panel`}
              aria-label={`${DAY_LABEL[day]}${day === today ? ", today" : ""}`}
              tabIndex={isSelected ? 0 : -1}
              onClick={() => setPicked(day)}
              onKeyDown={(event) => moveFocus(event, at)}
              className={cn(
                "min-h-11 rounded-lg text-sm font-semibold transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                isSelected
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:bg-background/60 hover:text-foreground",
                day === today &&
                  !isSelected &&
                  "text-foreground underline underline-offset-4",
              )}
            >
              {DAY_LABEL[day].slice(0, 3)}
            </button>
          );
        })}
      </div>
      <ul
        role="tabpanel"
        id={`${idBase}-panel`}
        aria-labelledby={`${idBase}-tab-${current.day}`}
        className="flex flex-col gap-2"
      >
        {current.periods.map((cell) => (
          <li
            key={cell.period}
            className="grid grid-cols-[minmax(0,1fr)_7.5rem] items-center gap-3"
          >
            <span className="text-sm">
              <span className="block font-semibold">
                {periodName(cell.period)}
              </span>
              <span className="block text-xs text-muted-foreground tabular-nums">
                {cell.start} to {cell.end}
              </span>
            </span>
            {renderCell(current.day, cell)}
          </li>
        ))}
      </ul>
    </div>
  );
}
