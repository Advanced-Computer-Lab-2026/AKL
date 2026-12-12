import { StatusPill } from "@/components/StatusPill";

import type { RoomRequestStatus } from "../api";
import { STATUS_LABEL } from "../labels";

const TONE = {
  PENDING: "default",
  APPROVED: "on",
  REJECTED: "off",
  CANCELLED: "muted",
} as const;

/** A room request's status, in the site's status pill colours. */
export function RoomRequestStatusPill({
  status,
}: {
  status: RoomRequestStatus;
}) {
  return <StatusPill tone={TONE[status]}>{STATUS_LABEL[status]}</StatusPill>;
}
