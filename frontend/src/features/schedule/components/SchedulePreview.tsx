import * as React from "react";

import { Dialog } from "@/components/Dialog";
import { SectionCard } from "@/components/SectionCard";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { buildPreview, type PreviewPart } from "../utils";
import { WeekAgenda } from "./WeekAgenda";
import { WeekGrid } from "./WeekGrid";

interface SchedulePreviewProps {
  parts: PreviewPart[];
  /** Shown instead of an empty calendar. */
  emptyText: string;
  /**
   * Untitled card with squeezed slots (code, type and room only) and a
   * "View full schedule" dialog, for schedules too dense to fit the card.
   */
  compact?: boolean;
  /** Drops the card title when the screen already says what the card is. */
  untitled?: boolean;
  /** What the dialog draws instead of `parts`, e.g. every tutorial slot of the group. */
  fullParts?: PreviewPart[];
  /** Marks sessions that overlap, for forms where a clash must be fixed. */
  highlightOverlaps?: boolean;
  /** Extra classes for the card, e.g. to fill a column. */
  className?: string;
  /** For scrolling to the card, e.g. after a row is picked on a phone. */
  id?: string;
}

/** The weekly calendar of the slots chosen so far. */
export function SchedulePreview({
  parts,
  emptyText,
  compact = false,
  untitled = false,
  fullParts,
  highlightOverlaps = true,
  className,
  id,
}: SchedulePreviewProps) {
  const [open, setOpen] = React.useState(false);
  const buttonRef = React.useRef<HTMLButtonElement>(null);
  const preview = buildPreview(parts);
  const hasSessions = Object.values(preview.week).some((s) => s.length > 0);

  return (
    <SectionCard
      id={id}
      title={compact || untitled ? undefined : "Schedule"}
      className={cn("scroll-mt-20 xl:min-h-0", className)}
    >
      {(!hasSessions || compact) && (
        <div className="mb-4 flex shrink-0 items-center justify-between gap-3 [&>button]:ml-auto">
          {!hasSessions && (
            <p className="text-sm text-muted-foreground">{emptyText}</p>
          )}
          {compact && hasSessions && (
            <Button
              ref={buttonRef}
              variant="outline"
              size="sm"
              onClick={() => setOpen(true)}
            >
              View full schedule
            </Button>
          )}
        </div>
      )}
      {hasSessions && (
        <div className="md:hidden print:hidden">
          <WeekAgenda
            schedule={preview}
            highlightOverlaps={highlightOverlaps}
          />
        </div>
      )}
      {/* An empty grid on a phone is just blank columns; the text above says it all. */}
      <div className="hidden min-h-0 flex-1 flex-col md:flex print:flex">
        <WeekGrid schedule={preview} highlightOverlaps={highlightOverlaps} />
      </div>

      {compact && (
        <Dialog
          open={open}
          onOpenChange={setOpen}
          title="Full schedule"
          returnFocusTo={buttonRef}
          wide
        >
          <div className="md:hidden">
            <WeekAgenda
              schedule={fullParts ? buildPreview(fullParts) : preview}
            />
          </div>
          <div className="hidden md:block">
            <WeekGrid
              schedule={fullParts ? buildPreview(fullParts) : preview}
            />
          </div>
        </Dialog>
      )}
    </SectionCard>
  );
}
