import { RecordField } from "@/components/RecordField";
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
      <dl className="grid gap-x-6 gap-y-5 sm:grid-cols-2 lg:grid-cols-4">
        <RecordField label="Student">
          <span className="block font-semibold">{student?.fullName}</span>
          <span className="text-sm text-muted-foreground tabular-nums">
            {student?.studentId}
          </span>
        </RecordField>
        <RecordField label="Course">
          <span className="block font-semibold">{course?.code}</span>
          <span className="text-sm text-muted-foreground">{course?.name}</span>
        </RecordField>
        <RecordField label="Component">
          {SLOT_TYPE_LABEL[request.slotType]}
        </RecordField>
        <RecordField label="Slot to change">
          <SlotDescription slot={request.currentSlot} />
        </RecordField>
        <RecordField label="Submitted">
          <span className="tabular-nums">{formatDate(request.createdAt)}</span>
        </RecordField>
        <RecordField label="Advisor">
          {advisor?.fullName ?? (
            <span className="text-muted-foreground">Not assigned</span>
          )}
        </RecordField>
        <RecordField label="Student's note">
          {request.note || (
            <span className="font-normal text-muted-foreground/80">No note.</span>
          )}
        </RecordField>
      </dl>
    </SectionCard>
  );
}
