import { Popover } from "@base-ui/react/popover";
import { Filter } from "lucide-react";
import type * as React from "react";

import {
  ACTION_BUTTON_CLASS,
  ACTION_BUTTON_IDLE_CLASS,
} from "@/components/actionButtonStyles";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface FilterPopoverProps {
  /** Filters (and the search) currently set. */
  activeCount: number;
  /** Resets every filter and the search. */
  onClear: () => void;
  /** The filter fields. */
  children: React.ReactNode;
}

/**
 * The filter button (icon plus "None active" / "1 active" / "N active") and the
 * panel it opens below it. Closes on outside click or Escape.
 */
export function FilterPopover({
  activeCount,
  onClear,
  children,
}: FilterPopoverProps) {
  const count = activeCount === 0 ? "None active" : `${activeCount} active`;

  return (
    <Popover.Root>
      <Popover.Trigger
        render={
          <button
            type="button"
            aria-label={`Filters: ${count}`}
            className={cn(ACTION_BUTTON_CLASS, ACTION_BUTTON_IDLE_CLASS)}
          />
        }
      >
        <Filter aria-hidden="true" />
        <span
          className={cn(
            "rounded-full px-2 py-0.5 text-sm font-semibold whitespace-nowrap",
            activeCount > 0
              ? "bg-primary text-primary-foreground"
              : "bg-course-1-foreground/10",
          )}
        >
          {count}
        </span>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner
          side="bottom"
          align="end"
          sideOffset={8}
          className="z-50 w-[min(46rem,calc(100vw-2rem))]"
        >
          <Popover.Popup className="max-h-[min(80vh,42rem)] overflow-y-auto rounded-2xl border border-border bg-popover p-5 text-popover-foreground shadow-lg outline-none origin-(--transform-origin) transition-[opacity,scale] duration-(--motion-fast) ease-(--ease-arrive) data-[ending-style]:scale-95 data-[ending-style]:opacity-0 data-[starting-style]:scale-95 data-[starting-style]:opacity-0 motion-reduce:transition-none">
            <Popover.Title className="sr-only">Filters</Popover.Title>
            {children}
            <div className="mt-5 flex justify-end">
              <Button
                variant="outline"
                disabled={activeCount === 0}
                onClick={onClear}
              >
                Clear filters
              </Button>
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
