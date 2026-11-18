import { DetailTile } from "@/components/DetailTile";
import { SectionCard } from "@/components/SectionCard";

import { formatDate, SLOT_TYPE_LABEL } from "../labels";
import type { SlotChangeRow } from "../types";
import { SlotChangeStatusPill } from "./SlotChangeStatusPill";
import { SlotDescription } from "./SlotDescription";

interface SlotChangeRequestSummaryProps {
  request: SlotChangeRow;
}

/** Req 46: what the student asked for, and the slot they hold now. */
export function SlotChangeRequestSummary({
  request,
}: SlotChangeRequestSummaryProps) {
  const { student, course, advisor } = request;

  return (
    <SectionCard
      title="Request"
      aside={<SlotChangeStatusPill status={request.status} />}
    >
      <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <DetailTile label="Student">
          <span className="block font-semibold">{student?.fullName}</span>
          <span className="text-sm text-muted-foreground tabular-nums">
            {student?.studentId}
          </span>
        </DetailTile>
        <DetailTile label="Course">
          <span className="block font-semibold">{course?.code}</span>
          <span className="text-sm text-muted-foreground">{course?.name}</span>
        </DetailTile>
        <DetailTile label="Component">
          {SLOT_TYPE_LABEL[request.slotType]}
        </DetailTile>
        <DetailTile label="Slot to change">
          <SlotDescription slot={request.currentSlot} />
        </DetailTile>
        <DetailTile label="Submitted">
          <span className="tabular-nums">{formatDate(request.createdAt)}</span>
        </DetailTile>
        <DetailTile label="Advisor">
          {advisor?.fullName ?? (
            <span className="text-muted-foreground">Not assigned</span>
          )}
        </DetailTile>
      </dl>
      <dl className="mt-3">
        <DetailTile label="Student's note">
          {request.note ?? (
            <span className="text-muted-foreground">No note.</span>
          )}
        </DetailTile>
      </dl>
    </SectionCard>
  );
}
