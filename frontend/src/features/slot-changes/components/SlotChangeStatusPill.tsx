import { StatusPill } from "@/components/StatusPill";

import { STATUS_LABEL, STATUS_TONE } from "../labels";
import type { SlotChangeStatus } from "../types";

interface SlotChangeStatusPillProps {
  status: SlotChangeStatus;
}

/** A request's status in the palette's pill tones: pending stands out, withdrawn recedes. */
export function SlotChangeStatusPill({ status }: SlotChangeStatusPillProps) {
  return (
    <StatusPill tone={STATUS_TONE[status]}>{STATUS_LABEL[status]}</StatusPill>
  );
}
