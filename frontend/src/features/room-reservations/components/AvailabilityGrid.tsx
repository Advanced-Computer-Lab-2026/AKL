import { Check } from "lucide-react";

import { cn } from "@/lib/utils";

import type { Availability, CellState, RoomDay } from "../api";
import { DAY_LABEL, timeRange } from "../labels";
import { PeriodGrid } from "./PeriodGrid";

export interface Pick {
  day: RoomDay;
  period: number;
}

const CELL_TEXT: Record<CellState, string> = {
  AVAILABLE: "Free",
  REQUESTED: "Sent",
  UNAVAILABLE: "No room",
  PASSED: "Over",
};

const CELL_NAME: Record<CellState, string> = {
  AVAILABLE: "a room is free",
  REQUESTED: "you already sent a request",
  UNAVAILABLE: "no room of this type is free",
  PASSED: "this period is over",
};

const CELL_TONE: Record<Exclude<CellState, "AVAILABLE">, string> = {
  REQUESTED: "border-transparent bg-pill text-pill-foreground",
  UNAVAILABLE: "border-transparent bg-muted text-muted-foreground",
  PASSED: "border-transparent bg-muted text-muted-foreground",
};

interface AvailabilityGridProps {
  availability: Availability;
  selected: Pick | null;
  onSelect: (pick: Pick) => void;
}

/**
 * The week for one room type: a free period can be picked, the others say why they can't.
 * It never shows how many places are left.
 */
export function AvailabilityGrid({
  availability,
  selected,
  onSelect,
}: AvailabilityGridProps) {
  return (
    <PeriodGrid
      caption="Days and periods this week, and whether a room of this type is free"
      days={availability.days}
      renderCell={(day, cell) => {
        const isSelected =
          selected?.day === day && selected.period === cell.period;
        const canPick = cell.state === "AVAILABLE";
        return (
          <button
            type="button"
            disabled={!canPick}
            aria-pressed={canPick ? isSelected : undefined}
            aria-label={`${DAY_LABEL[day]}, ${timeRange(cell.start, cell.end)}: ${CELL_NAME[cell.state]}`}
            onClick={() => onSelect({ day, period: cell.period })}
            className={cn(
              "flex h-12 w-full items-center justify-center gap-1 rounded-control border text-xs font-semibold transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 motion-reduce:transition-none",
              canPick
                ? isSelected
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card hover:bg-pill hover:text-pill-foreground"
                : cn("cursor-not-allowed", CELL_TONE[cell.state as keyof typeof CELL_TONE]),
            )}
          >
            {isSelected && <Check aria-hidden="true" className="size-3.5" />}
            {CELL_TEXT[cell.state]}
          </button>
        );
      }}
    />
  );
}
