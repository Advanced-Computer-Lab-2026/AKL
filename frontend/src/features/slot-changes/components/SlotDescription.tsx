import { formatSlotTime, SLOT_TYPE_LABEL } from "../labels";
import type { SlotSummary } from "../types";

interface SlotDescriptionProps {
  slot: SlotSummary | null;
}

/** A group in two lines: its component and number, then when and where it meets. */
export function SlotDescription({ slot }: SlotDescriptionProps) {
  if (!slot) return <span className="text-muted-foreground">—</span>;

  return (
    <div className="min-w-0">
      <span className="font-semibold">
        {SLOT_TYPE_LABEL[slot.type]} · Group {slot.groupNumber}
      </span>
      <p className="text-sm text-muted-foreground tabular-nums">
        {formatSlotTime(slot)} · Room {slot.room}
      </p>
    </div>
  );
}
