import * as React from "react";

import { Dialog } from "@/components/Dialog";
import { SectionCard } from "@/components/SectionCard";
import { Button } from "@/components/ui/button";

import { buildPreview, type PreviewPart } from "../utils";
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
}

/** The weekly calendar of the slots chosen so far. */
export function SchedulePreview({
  parts,
  emptyText,
  compact = false,
  untitled = false,
  fullParts,
  highlightOverlaps = false,
  className,
}: SchedulePreviewProps) {
  const [open, setOpen] = React.useState(false);
  const buttonRef = React.useRef<HTMLButtonElement>(null);
  const preview = buildPreview(parts);
  const hasSessions = Object.values(preview.week).some((s) => s.length > 0);

  return (
    <SectionCard
      title={compact || untitled ? undefined : "Schedule"}
      className={className ? `xl:min-h-0 ${className}` : "xl:min-h-0"}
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
      <WeekGrid schedule={preview} highlightOverlaps={highlightOverlaps} />

      {compact && (
        <Dialog
          open={open}
          onOpenChange={setOpen}
          title="Full schedule"
          returnFocusTo={buttonRef}
          wide
        >
          <WeekGrid schedule={fullParts ? buildPreview(fullParts) : preview} />
        </Dialog>
      )}
    </SectionCard>
  );
}
